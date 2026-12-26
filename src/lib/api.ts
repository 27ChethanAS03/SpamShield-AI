import { supabaseAuthFetch } from './supabase';
import type {
  AnalyticsSummary,
  AppTheme,
  HeaderSecurityAnalysis,
  HealthStatus,
  HistoryItem,
  MessageSourceType,
  ModelMetricsReport,
  NotificationPreferences,
  PhishingAssessment,
  PredictionResult,
  UserProfile,
  UserSettingsData,
} from './types';

async function parseResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchHealth(): Promise<HealthStatus> {
  const res = await fetch('/api/health');
  return parseResponse<HealthStatus>(res);
}

export async function fetchModelMetrics(): Promise<ModelMetricsReport> {
  const res = await fetch('/api/model-metrics');
  return parseResponse<ModelMetricsReport>(res);
}

export async function predictDemoMessage(payload: {
  subject?: string;
  message: string;
  sourceType: MessageSourceType;
  headers?: string;
}): Promise<PredictionResult> {
  const res = await fetch('/api/predict/demo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseResponse<PredictionResult>(res);
}

export async function predictAndSaveMessage(payload: {
  subject?: string;
  message: string;
  sourceType: MessageSourceType;
  headers?: string;
}): Promise<PredictionResult> {
  const res = await supabaseAuthFetch('/api/predict', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return parseResponse<PredictionResult>(res);
}

export async function analyzePhishing(payload: {
  subject?: string;
  message: string;
}): Promise<PhishingAssessment> {
  const res = await fetch('/api/analyze/phishing', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseResponse<PhishingAssessment>(res);
}

export async function analyzeEmailHeaders(headers: string): Promise<HeaderSecurityAnalysis> {
  const res = await fetch('/api/analyze/headers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ headers }),
  });
  return parseResponse<HeaderSecurityAnalysis>(res);
}

export async function fetchHistory(
  params: {
    classification?: string;
    sourceType?: string;
    search?: string;
    limit?: number;
  } = {},
): Promise<{ items: HistoryItem[]; total: number }> {
  const query = new URLSearchParams();
  if (params.classification && params.classification !== 'ALL') {
    query.set('classification', params.classification);
  }
  if (params.sourceType && params.sourceType !== 'all') {
    query.set('sourceType', params.sourceType);
  }
  if (params.search && params.search.trim()) {
    query.set('search', params.search.trim());
  }
  if (params.limit) {
    query.set('limit', String(params.limit));
  }
  const qs = query.toString();
  const res = await supabaseAuthFetch(`/api/history${qs ? `?${qs}` : ''}`);
  return parseResponse<{ items: HistoryItem[]; total: number }>(res);
}

export async function deleteHistoryRecord(id: string): Promise<{ deleted: boolean; id: string }> {
  const res = await supabaseAuthFetch(`/api/history/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return parseResponse<{ deleted: boolean; id: string }>(res);
}

export async function fetchAnalytics(): Promise<AnalyticsSummary> {
  const res = await supabaseAuthFetch('/api/analytics');
  return parseResponse<AnalyticsSummary>(res);
}

export async function fetchProfile(): Promise<{
  profile: UserProfile;
  settings: UserSettingsData;
}> {
  const res = await supabaseAuthFetch('/api/profile');
  return parseResponse<{ profile: UserProfile; settings: UserSettingsData }>(res);
}

export async function updateProfile(fullName: string): Promise<{ profile: UserProfile }> {
  const res = await supabaseAuthFetch('/api/profile', {
    method: 'PUT',
    body: JSON.stringify({ fullName }),
  });
  return parseResponse<{ profile: UserProfile }>(res);
}

export async function updateSettings(payload: {
  theme?: AppTheme;
  notificationPreferences?: NotificationPreferences;
}): Promise<{ settings: UserSettingsData }> {
  const res = await supabaseAuthFetch('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return parseResponse<{ settings: UserSettingsData }>(res);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function exportHistoryToCsv(items: HistoryItem[]): void {
  const headers = [
    'ID',
    'Timestamp',
    'Source',
    'Subject',
    'Classification',
    'Confidence (%)',
    'Spam Prob (%)',
    'Message',
  ];
  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const lines = [
    headers.join(','),
    ...items.map((item) =>
      [
        item.id,
        item.createdAt,
        item.sourceType,
        item.subject,
        item.classification,
        item.confidenceScore.toFixed(2),
        item.spamProbability.toFixed(2),
        item.message,
      ]
        .map(escapeCsv)
        .join(','),
    ),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `spamshield-history-${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
