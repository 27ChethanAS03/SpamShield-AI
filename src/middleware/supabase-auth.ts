import type { Request, Response, NextFunction } from 'express';
import { getSupabaseAdmin, getSupabaseMissingEnv } from '../lib/supabase-admin.ts';

export interface SupabaseAuthUser {
  id: string;
  email: string;
  fullName?: string;
}

export interface SupabaseAuthRequest extends Request {
  user?: SupabaseAuthUser;
}

export const requireSupabaseAuth = async (
  req: SupabaseAuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    res.status(503).json({
      error:
        'Supabase PostgreSQL is not configured yet. Add SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VITE_SUPABASE_URL, and VITE_SUPABASE_ANON_KEY to enable authentication and persistence.',
      code: 'SUPABASE_NOT_CONFIGURED',
      missingEnv: getSupabaseMissingEnv(),
    });
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing authentication token.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty authentication token.' });
    return;
  }

  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) {
      res.status(401).json({ error: 'Unauthorized: Invalid or expired Supabase session.' });
      return;
    }

    const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
    const fullName =
      typeof meta.full_name === 'string' && meta.full_name.trim()
        ? meta.full_name.trim()
        : undefined;

    req.user = {
      id: data.user.id,
      email: data.user.email ?? '',
      fullName,
    };
    next();
  } catch (err) {
    console.error('Supabase token verification failed:', err);
    res.status(401).json({ error: 'Unauthorized: Token verification failed.' });
  }
};
