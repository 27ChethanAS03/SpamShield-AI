import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import http from 'node:http';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import {
  deleteSupabaseHistoryRecord,
  getOrCreateSupabaseProfile,
  getSupabaseAnalytics,
  getSupabaseUserSettings,
  listSupabaseHistory,
  saveSupabaseDetection,
  saveSupabaseUserSettings,
  updateSupabaseProfileName,
} from './src/db/supabase-repository.ts';
import { classifyMessage, getModelReport, isModelReady } from './src/lib/classifier.ts';
import { analyzeEmailHeaders } from './src/lib/header-analyzer.ts';
import { analyzePhishingRisk } from './src/lib/phishing-analyzer.ts';
import {
  getSupabaseAdmin,
  getSupabaseMissingEnv,
  isSupabaseAdminConfigured,
  isSupabaseClientConfigured,
} from './src/lib/supabase-admin.ts';
import {
  requireSupabaseAuth,
  type SupabaseAuthRequest,
} from './src/middleware/supabase-auth.ts';

function resolveServerPort(): number {
  const portFlagIdx = process.argv.indexOf('--port');
  if (portFlagIdx !== -1 && process.argv[portFlagIdx + 1]) {
    const parsed = Number(process.argv[portFlagIdx + 1]);
    if (Number.isInteger(parsed) && parsed > 0 && parsed < 65536) {
      return parsed;
    }
  }
  const explicit = Number(process.env.APP_PORT ?? '');
  if (Number.isInteger(explicit) && explicit > 0 && explicit < 65536) {
    return explicit;
  }
  // AI Studio dev proxy always expects port 3000 even if container shell sets PORT=8080 for nginx.
  if (process.env.NODE_ENV !== 'production') {
    return 3000;
  }
  const envPort = Number(process.env.PORT ?? 3000);
  return Number.isInteger(envPort) && envPort > 0 ? envPort : 3000;
}

const PORT = resolveServerPort();
const isProd = process.env.NODE_ENV === 'production';

const predictSchema = z.object({
  subject: z.string().max(240).optional().default(''),
  message: z
    .string()
    .trim()
    .min(3, 'Message must be at least 3 characters long.')
    .max(10000, 'Message exceeds 10,000 character limit.'),
  sourceType: z.enum(['email', 'sms']).optional().default('email'),
  headers: z.string().max(32000, 'Email headers exceed 32,000 character limit.').optional().default(''),
});

const phishingSchema = z.object({
  subject: z.string().max(240).optional().default(''),
  message: z
    .string()
    .trim()
    .min(1, 'Please enter message text or a URL to analyze.')
    .max(10000, 'Input exceeds 10,000 character limit.'),
});

const headerSchema = z.object({
  headers: z
    .string()
    .trim()
    .min(3, 'Please paste raw email headers to analyze.')
    .max(32000, 'Email headers exceed 32,000 character limit.'),
});

const profileUpdateSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters.')
    .max(80, 'Name must be 80 characters or fewer.'),
});

const settingsUpdateSchema = z.object({
  theme: z.enum(['dark', 'light']).optional(),
  notificationPreferences: z
    .object({
      spamAlerts: z.boolean(),
      weeklyDigest: z.boolean(),
      highConfidenceOnly: z.boolean(),
    })
    .optional(),
});

const uuidSchema = z.string().uuid('Invalid record identifier.');

const demoWindowHits = new Map<string, number[]>();
const DEMO_LIMIT = 30;
const DEMO_WINDOW_MS = 60_000;

function checkDemoRateLimit(ip: string): boolean {
  const now = Date.now();
  const prev = demoWindowHits.get(ip) ?? [];
  const active = prev.filter((ts) => now - ts < DEMO_WINDOW_MS);
  if (active.length >= DEMO_LIMIT) {
    demoWindowHits.set(ip, active);
    return false;
  }
  active.push(now);
  demoWindowHits.set(ip, active);
  return true;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Public health check (honest ML + Supabase status)
  const handleHealth = (_req: Request, res: Response) => {
    const modelReady = isModelReady();
    const sbAdmin = isSupabaseAdminConfigured();
    const sbClient = isSupabaseClientConfigured();
    res.json({
      status: modelReady ? 'healthy' : 'degraded',
      service: 'SpamShield AI',
      modelLoaded: modelReady,
      algorithm: 'TF-IDF + Multinomial Naive Bayes',
      dataset: 'UCI SMS Spam Collection',
      databaseProvider: 'supabase',
      supabaseConfigured: sbAdmin,
      supabaseClientConfigured: sbClient,
      missingEnv: getSupabaseMissingEnv(),
      capabilities: {
        explainableAi: true,
        phishingDetection: true,
        headerSecurityAnalysis: true,
      },
      timestamp: new Date().toISOString(),
    });
  };
  app.get('/api/health', handleHealth);

  // Real trained ML evaluation metrics (always available without Supabase)
  app.get('/api/model-metrics', (_req: Request, res: Response) => {
    try {
      res.json(getModelReport());
    } catch (error) {
      console.error('Failed to read model evaluation report:', error);
      res.status(500).json({ error: 'Model evaluation report is unavailable.' });
    }
  });

  // Public rate-limited real ML inference endpoint (no DB write)
  app.post('/api/predict/demo', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkDemoRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
      return;
    }
    const parsed = predictSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid message payload.' });
      return;
    }
    try {
      const result = classifyMessage({
        subject: parsed.data.subject,
        message: parsed.data.message,
        sourceType: parsed.data.sourceType,
        savedToDatabase: false,
      });
      const phishing = analyzePhishingRisk({
        subject: parsed.data.subject,
        message: parsed.data.message,
      });
      const rawHeaders = parsed.data.headers.trim();
      const headerAnalysis = rawHeaders ? analyzeEmailHeaders(rawHeaders) : null;
      res.json({
        ...result,
        phishing,
        headerAnalysis,
      });
    } catch (error) {
      console.error('Demo prediction failed:', error);
      res.status(500).json({ error: 'Unable to run spam classification right now.' });
    }
  });

  // Standalone rate-limited phishing risk & URL analysis (static inspection, zero SSRF)
  app.post('/api/analyze/phishing', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkDemoRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
      return;
    }
    const parsed = phishingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid phishing input.' });
      return;
    }
    try {
      const assessment = analyzePhishingRisk({
        subject: parsed.data.subject,
        message: parsed.data.message,
      });
      res.json(assessment);
    } catch (error) {
      console.error('Phishing analysis failed:', error);
      res.status(500).json({ error: 'Unable to run phishing risk analysis right now.' });
    }
  });

  // Standalone rate-limited RFC 5322 email header security analysis
  app.post('/api/analyze/headers', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkDemoRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
      return;
    }
    const parsed = headerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid email headers.' });
      return;
    }
    try {
      const analysis = analyzeEmailHeaders(parsed.data.headers);
      res.json(analysis);
    } catch (error) {
      console.error('Header analysis failed:', error);
      res.status(500).json({ error: 'Unable to analyze email headers right now.' });
    }
  });

  // Protected: Real prediction + Supabase PostgreSQL persistence
  app.post('/api/predict', requireSupabaseAuth, async (req: SupabaseAuthRequest, res: Response) => {
    const parsed = predictSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid message payload.' });
      return;
    }
    try {
      const sb = getSupabaseAdmin()!;
      await getOrCreateSupabaseProfile(sb, req.user!);
      const prediction = classifyMessage({
        subject: parsed.data.subject,
        message: parsed.data.message,
        sourceType: parsed.data.sourceType,
        savedToDatabase: true,
      });
      const phishing = analyzePhishingRisk({
        subject: parsed.data.subject,
        message: parsed.data.message,
      });
      const rawHeaders = parsed.data.headers.trim();
      const headerAnalysis = rawHeaders ? analyzeEmailHeaders(rawHeaders) : null;

      const saved = await saveSupabaseDetection(sb, {
        userId: req.user!.id,
        subject: prediction.subject,
        message: prediction.message,
        sourceType: prediction.sourceType,
        classification: prediction.classification,
        confidenceScore: prediction.confidenceScore,
        spamProbability: prediction.spamProbability,
        indicators: prediction.topContributors,
      });

      res.status(201).json({
        ...prediction,
        phishing,
        headerAnalysis,
        id: saved.id,
        analyzedAt: saved.createdAt,
        savedToDatabase: true,
      });
    } catch (error) {
      console.error('Authenticated prediction failed:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Unable to complete analysis.',
      });
    }
  });

  // Protected: Supabase detection history with search & filtering
  app.get('/api/history', requireSupabaseAuth, async (req: SupabaseAuthRequest, res: Response) => {
    try {
      const sb = getSupabaseAdmin()!;
      await getOrCreateSupabaseProfile(sb, req.user!);
      const classification =
        typeof req.query.classification === 'string' ? req.query.classification : undefined;
      const sourceType =
        typeof req.query.sourceType === 'string' ? req.query.sourceType : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const limitParam = typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined;

      const items = await listSupabaseHistory(sb, {
        userId: req.user!.id,
        classification,
        sourceType,
        search,
        limit: Number.isFinite(limitParam) ? limitParam : 100,
      });
      res.json({ items, total: items.length });
    } catch (error) {
      console.error('History fetch failed:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Unable to load detection history.',
      });
    }
  });

  // Protected: Delete single detection record owned by authenticated Supabase user
  app.delete(
    '/api/history/:id',
    requireSupabaseAuth,
    async (req: SupabaseAuthRequest, res: Response) => {
      const idParse = uuidSchema.safeParse(req.params.id);
      if (!idParse.success) {
        res.status(400).json({ error: 'Invalid record identifier.' });
        return;
      }
      try {
        const sb = getSupabaseAdmin()!;
        const deleted = await deleteSupabaseHistoryRecord(sb, req.user!.id, idParse.data);
        if (!deleted) {
          res.status(404).json({ error: 'Record not found.' });
          return;
        }
        res.json({ deleted: true, id: idParse.data });
      } catch (error) {
        console.error('History delete failed:', error);
        res.status(500).json({
          error: error instanceof Error ? error.message : 'Unable to delete record.',
        });
      }
    },
  );

  // Protected: Live Supabase PostgreSQL analytics
  app.get('/api/analytics', requireSupabaseAuth, async (req: SupabaseAuthRequest, res: Response) => {
    try {
      const sb = getSupabaseAdmin()!;
      await getOrCreateSupabaseProfile(sb, req.user!);
      const analytics = await getSupabaseAnalytics(sb, req.user!.id);
      res.json(analytics);
    } catch (error) {
      console.error('Analytics fetch failed:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Unable to load analytics.',
      });
    }
  });

  // Protected: Profile read & update
  app.get('/api/profile', requireSupabaseAuth, async (req: SupabaseAuthRequest, res: Response) => {
    try {
      const sb = getSupabaseAdmin()!;
      const profile = await getOrCreateSupabaseProfile(sb, req.user!);
      const settings = await getSupabaseUserSettings(sb, req.user!.id);
      res.json({ profile, settings });
    } catch (error) {
      console.error('Profile fetch failed:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Unable to load profile.',
      });
    }
  });

  app.put('/api/profile', requireSupabaseAuth, async (req: SupabaseAuthRequest, res: Response) => {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid profile data.' });
      return;
    }
    try {
      const sb = getSupabaseAdmin()!;
      await getOrCreateSupabaseProfile(sb, req.user!);
      const profile = await updateSupabaseProfileName(sb, req.user!.id, parsed.data.fullName);
      res.json({ profile });
    } catch (error) {
      console.error('Profile update failed:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Unable to update profile.',
      });
    }
  });

  // Protected: Settings read & update
  app.get('/api/settings', requireSupabaseAuth, async (req: SupabaseAuthRequest, res: Response) => {
    try {
      const sb = getSupabaseAdmin()!;
      await getOrCreateSupabaseProfile(sb, req.user!);
      const settings = await getSupabaseUserSettings(sb, req.user!.id);
      res.json({ settings });
    } catch (error) {
      console.error('Settings fetch failed:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Unable to load settings.',
      });
    }
  });

  app.put('/api/settings', requireSupabaseAuth, async (req: SupabaseAuthRequest, res: Response) => {
    const parsed = settingsUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid settings payload.' });
      return;
    }
    try {
      const sb = getSupabaseAdmin()!;
      await getOrCreateSupabaseProfile(sb, req.user!);
      const settings = await saveSupabaseUserSettings(sb, req.user!.id, parsed.data);
      res.json({ settings });
    } catch (error) {
      console.error('Settings update failed:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Unable to save settings.',
      });
    }
  });

  const httpServer = http.createServer(app);
  const hmrDisabled = process.env.DISABLE_HMR === 'true';

  // Serve frontend: Vite middleware in dev (with allowedHosts: true), dist/ in production
  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ...(hmrDisabled
          ? { hmr: false, ws: false, watch: null }
          : { ws: { server: httpServer } }),
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `SpamShield AI listening on http://0.0.0.0:${PORT} (mode=${isProd ? 'production' : 'development'}, hmr=${hmrDisabled ? 'disabled' : 'attached'}, supabase=${isSupabaseAdminConfigured() ? 'configured' : 'pending_env'})`,
    );
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start SpamShield AI server:', err);
  process.exit(1);
});
