import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  AnalyticsSummary,
  AppTheme,
  HistoryItem,
  IndicatorTerm,
  MessageSourceType,
  NotificationPreferences,
  UserProfile,
  UserSettingsData,
} from '../lib/types.ts';

const DEFAULT_NOTIFICATIONS: NotificationPreferences = {
  spamAlerts: true,
  weeklyDigest: false,
  highConfidenceOnly: true,
};

function sanitizeIndicators(raw: unknown): IndicatorTerm[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is IndicatorTerm =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as IndicatorTerm).term === 'string' &&
        typeof (item as IndicatorTerm).weight === 'number',
    )
    .map((item) => ({
      term: item.term,
      weight: Number(item.weight),
      direction: item.direction === 'spam' ? 'spam' : 'legitimate',
      count: typeof item.count === 'number' ? item.count : 1,
    }));
}

function mapHistoryRow(row: Record<string, unknown>): HistoryItem {
  return {
    id: String(row.id ?? ''),
    subject: typeof row.subject === 'string' ? row.subject : '',
    message: typeof row.message === 'string' ? row.message : '',
    sourceType: (row.source_type === 'sms' ? 'sms' : 'email') as MessageSourceType,
    classification: row.classification === 'SPAM' ? 'SPAM' : 'NOT SPAM',
    confidenceScore: Number(row.confidence_score ?? 0),
    spamProbability: Number(row.spam_probability ?? 0),
    indicators: sanitizeIndicators(row.indicators),
    createdAt:
      typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
  };
}

export async function getOrCreateSupabaseProfile(
  sb: SupabaseClient,
  user: { id: string; email: string; fullName?: string },
): Promise<UserProfile> {
  const { data: existing, error: selectErr } = await sb
    .from('profiles')
    .select('id, full_name, email, created_at')
    .eq('id', user.id)
    .maybeSingle();

  if (selectErr) {
  console.error('Supabase profile select failed:', {
    code: selectErr.code,
    message: selectErr.message,
    details: selectErr.details,
    hint: selectErr.hint,
  });

  throw new Error(
    `Supabase profile error: ${selectErr.code} - ${selectErr.message}`
  );
}

  if (existing) {
    return {
      id: String(existing.id),
      fullName: String(existing.full_name ?? 'Analyst'),
      email: String(existing.email ?? user.email),
      createdAt: String(existing.created_at ?? new Date().toISOString()),
    };
  }

  const initialName = user.fullName || user.email.split('@')[0] || 'Analyst';
  const { data: inserted, error: insertErr } = await sb
    .from('profiles')
    .upsert(
      {
        id: user.id,
        full_name: initialName,
        email: user.email,
      },
      { onConflict: 'id' },
    )
    .select('id, full_name, email, created_at')
    .single();

  if (insertErr || !inserted) {
    console.error('Supabase profile upsert failed:', insertErr);
    throw new Error('Unable to create user profile in Supabase.');
  }

  await sb
    .from('user_settings')
    .upsert(
      {
        user_id: user.id,
        theme: 'dark',
        notification_preferences: DEFAULT_NOTIFICATIONS,
      },
      { onConflict: 'user_id', ignoreDuplicates: true },
    );

  return {
    id: String(inserted.id),
    fullName: String(inserted.full_name ?? initialName),
    email: String(inserted.email ?? user.email),
    createdAt: String(inserted.created_at ?? new Date().toISOString()),
  };
}

export async function updateSupabaseProfileName(
  sb: SupabaseClient,
  userId: string,
  fullName: string,
): Promise<UserProfile> {
  const { data, error } = await sb
    .from('profiles')
    .update({ full_name: fullName.trim() })
    .eq('id', userId)
    .select('id, full_name, email, created_at')
    .single();

  if (error || !data) {
    console.error('Supabase profile update failed:', error);
    throw new Error('Unable to update user profile.');
  }

  return {
    id: String(data.id),
    fullName: String(data.full_name),
    email: String(data.email),
    createdAt: String(data.created_at),
  };
}

export async function getSupabaseUserSettings(
  sb: SupabaseClient,
  userId: string,
): Promise<UserSettingsData> {
  const { data, error } = await sb
    .from('user_settings')
    .select('theme, notification_preferences, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    console.error('Supabase settings select failed:', error);
    throw new Error('Unable to load user settings.');
  }

  if (!data) {
    const { data: created, error: insertErr } = await sb
      .from('user_settings')
      .upsert(
        {
          user_id: userId,
          theme: 'dark',
          notification_preferences: DEFAULT_NOTIFICATIONS,
        },
        { onConflict: 'user_id' },
      )
      .select('theme, notification_preferences, updated_at')
      .single();

    if (insertErr || !created) {
      console.error('Supabase settings create failed:', insertErr);
      throw new Error('Unable to initialize user settings.');
    }

    return {
      theme: created.theme === 'light' ? 'light' : 'dark',
      notificationPreferences:
        (created.notification_preferences as NotificationPreferences) ?? DEFAULT_NOTIFICATIONS,
      updatedAt: String(created.updated_at ?? new Date().toISOString()),
    };
  }

  return {
    theme: data.theme === 'light' ? 'light' : 'dark',
    notificationPreferences: {
      ...DEFAULT_NOTIFICATIONS,
      ...((data.notification_preferences as Partial<NotificationPreferences>) ?? {}),
    },
    updatedAt: String(data.updated_at ?? new Date().toISOString()),
  };
}

export async function saveSupabaseUserSettings(
  sb: SupabaseClient,
  userId: string,
  input: { theme?: AppTheme; notificationPreferences?: NotificationPreferences },
): Promise<UserSettingsData> {
  const current = await getSupabaseUserSettings(sb, userId);
  const nextTheme: AppTheme =
    input.theme === 'light' || input.theme === 'dark' ? input.theme : current.theme;
  const nextNotifs: NotificationPreferences = input.notificationPreferences
    ? {
        spamAlerts: Boolean(input.notificationPreferences.spamAlerts),
        weeklyDigest: Boolean(input.notificationPreferences.weeklyDigest),
        highConfidenceOnly: Boolean(input.notificationPreferences.highConfidenceOnly),
      }
    : current.notificationPreferences;

  const { data, error } = await sb
    .from('user_settings')
    .upsert(
      {
        user_id: userId,
        theme: nextTheme,
        notification_preferences: nextNotifs,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    )
    .select('theme, notification_preferences, updated_at')
    .single();

  if (error || !data) {
    console.error('Supabase settings save failed:', error);
    throw new Error('Unable to save user settings.');
  }

  return {
    theme: data.theme === 'light' ? 'light' : 'dark',
    notificationPreferences: {
      ...DEFAULT_NOTIFICATIONS,
      ...((data.notification_preferences as Partial<NotificationPreferences>) ?? {}),
    },
    updatedAt: String(data.updated_at ?? new Date().toISOString()),
  };
}

export async function saveSupabaseDetection(
  sb: SupabaseClient,
  params: {
    userId: string;
    subject: string;
    message: string;
    sourceType: MessageSourceType;
    classification: 'SPAM' | 'NOT SPAM';
    confidenceScore: number;
    spamProbability: number;
    indicators: IndicatorTerm[];
  },
): Promise<HistoryItem> {
  const { data, error } = await sb
    .from('detection_history')
    .insert({
      user_id: params.userId,
      subject: params.subject,
      message: params.message,
      source_type: params.sourceType,
      classification: params.classification,
      confidence_score: params.confidenceScore,
      spam_probability: params.spamProbability,
      indicators: params.indicators,
    })
    .select('*')
    .single();

  if (error || !data) {
    console.error('Supabase detection insert failed:', error);
    throw new Error('Unable to save detection record to Supabase.');
  }

  return mapHistoryRow(data as Record<string, unknown>);
}

export async function listSupabaseHistory(
  sb: SupabaseClient,
  params: {
    userId: string;
    classification?: string;
    sourceType?: string;
    search?: string;
    limit?: number;
  },
): Promise<HistoryItem[]> {
  const safeLimit = Math.min(Math.max(params.limit ?? 100, 1), 250);
  let query = sb
    .from('detection_history')
    .select('*')
    .eq('user_id', params.userId)
    .order('created_at', { ascending: false })
    .limit(safeLimit);

  if (params.classification === 'SPAM' || params.classification === 'NOT SPAM') {
    query = query.eq('classification', params.classification);
  }
  if (params.sourceType === 'email' || params.sourceType === 'sms') {
    query = query.eq('source_type', params.sourceType);
  }
  if (params.search && params.search.trim()) {
    const clean = params.search.trim().replace(/[%,()]/g, ' ');
    if (clean) {
      query = query.or(`message.ilike.%${clean}%,subject.ilike.%${clean}%`);
    }
  }

  const { data, error } = await query;
  if (error) {
    console.error('Supabase history fetch failed:', error);
    throw new Error('Unable to load detection history from Supabase.');
  }

  return (data ?? []).map((row) => mapHistoryRow(row as Record<string, unknown>));
}

export async function deleteSupabaseHistoryRecord(
  sb: SupabaseClient,
  userId: string,
  recordId: string,
): Promise<boolean> {
  const { data, error } = await sb
    .from('detection_history')
    .delete()
    .eq('id', recordId)
    .eq('user_id', userId)
    .select('id');

  if (error) {
    console.error('Supabase history delete failed:', error);
    throw new Error('Unable to delete record from Supabase.');
  }
  return Array.isArray(data) && data.length > 0;
}

export async function getSupabaseAnalytics(
  sb: SupabaseClient,
  userId: string,
): Promise<AnalyticsSummary> {
  const { data, error } = await sb
    .from('detection_history')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Supabase analytics fetch failed:', error);
    throw new Error('Unable to load analytics from Supabase.');
  }

  const rows = (data ?? []).map((r) => mapHistoryRow(r as Record<string, unknown>));
  const totalAnalyzed = rows.length;
  let spamDetected = 0;
  let emailCount = 0;
  let smsCount = 0;
  let confSum = 0;
  let spamConfSum = 0;

  const trendMap = new Map<string, { spam: number; legitimate: number }>();
  const buckets = [
    { range: '50-65%', min: 50, max: 65, spam: 0, legitimate: 0 },
    { range: '65-80%', min: 65, max: 80, spam: 0, legitimate: 0 },
    { range: '80-90%', min: 80, max: 90, spam: 0, legitimate: 0 },
    { range: '90-95%', min: 90, max: 95, spam: 0, legitimate: 0 },
    { range: '95-100%', min: 95, max: 101, spam: 0, legitimate: 0 },
  ];

  for (const row of rows) {
    const isSpam = row.classification === 'SPAM';
    if (isSpam) {
      spamDetected += 1;
      spamConfSum += row.confidenceScore;
    }
    if (row.sourceType === 'sms') smsCount += 1;
    else emailCount += 1;
    confSum += row.confidenceScore;

    const isoDay = row.createdAt.slice(0, 10);
    const entry = trendMap.get(isoDay) ?? { spam: 0, legitimate: 0 };
    if (isSpam) entry.spam += 1;
    else entry.legitimate += 1;
    trendMap.set(isoDay, entry);

    for (const bucket of buckets) {
      if (row.confidenceScore >= bucket.min && row.confidenceScore < bucket.max) {
        if (isSpam) bucket.spam += 1;
        else bucket.legitimate += 1;
        break;
      }
    }
  }

  const legitimateCount = totalAnalyzed - spamDetected;
  const spamPercentage = totalAnalyzed
    ? Number(((spamDetected / totalAnalyzed) * 100).toFixed(1))
    : 0;
  const avgConfidence = totalAnalyzed ? Number((confSum / totalAnalyzed).toFixed(1)) : 0;
  const avgSpamConfidence = spamDetected ? Number((spamConfSum / spamDetected).toFixed(1)) : 0;

  const today = new Date();
  const dayKeys = new Set<string>();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - i);
    dayKeys.add(d.toISOString().slice(0, 10));
  }
  for (const key of trendMap.keys()) {
    dayKeys.add(key);
  }

  const sortedDays = Array.from(dayKeys).sort();
  const dailyTrend = sortedDays.map((isoDay) => {
    const counts = trendMap.get(isoDay) ?? { spam: 0, legitimate: 0 };
    const parsed = new Date(`${isoDay}T00:00:00Z`);
    const label = parsed.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
    return {
      date: isoDay,
      label,
      spam: counts.spam,
      legitimate: counts.legitimate,
      total: counts.spam + counts.legitimate,
    };
  });

  return {
    totalAnalyzed,
    spamDetected,
    legitimateCount,
    spamPercentage,
    avgConfidence,
    avgSpamConfidence,
    emailCount,
    smsCount,
    dailyTrend,
    distribution: [
      { name: 'Spam', value: spamDetected },
      { name: 'Legitimate', value: legitimateCount },
    ],
    confidenceHistogram: buckets.map(({ range, spam, legitimate }) => ({
      range,
      spam,
      legitimate,
    })),
    recentDetections: rows.slice(0, 6),
  };
}
