export type ClassificationLabel = 'SPAM' | 'NOT SPAM';
export type MessageSourceType = 'email' | 'sms';
export type AppTheme = 'dark' | 'light';

export interface IndicatorTerm {
  term: string;
  weight: number;
  direction: 'spam' | 'legitimate';
  count: number;
}

export interface ExplainabilityBreakdown {
  basePriorLogOdds: number;
  baseSpamPriorPct: number;
  totalSpamShift: number;
  totalLegitimateShift: number;
  finalLogOdds: number;
  wordContributors: IndicatorTerm[];
  phraseContributors: IndicatorTerm[];
  semanticTokens: IndicatorTerm[];
  summaryText: string;
  decisionFactors: string[];
  highlightedTokens: Array<{
    term: string;
    direction: 'spam' | 'legitimate';
    weight: number;
  }>;
}

export type PhishingRiskLevel =
  | 'Insufficient Evidence'
  | 'Low Risk'
  | 'Suspicious'
  | 'High Risk';

export interface PhishingSignal {
  code: string;
  label: string;
  severity: 'info' | 'low' | 'medium' | 'high';
  detail: string;
  points: number;
}

export interface AnalyzedUrl {
  raw: string;
  normalizedUrl: string;
  protocol: string;
  hostname: string;
  registrableDomain: string;
  tld: string;
  isShortened: boolean;
  shortenerName: string | null;
  isIpHost: boolean;
  isPunycode: boolean;
  hasUserinfoTrick: boolean;
  subdomainDepth: number;
  impersonatedBrand: string | null;
  hasSuspiciousPath: boolean;
  suspiciousPathMatches: string[];
  hasSuspiciousTld: boolean;
  hasNonStandardPort: boolean;
  riskScore: number;
  riskLevel: PhishingRiskLevel;
  findings: PhishingSignal[];
}

export interface PhishingAssessment {
  riskLevel: PhishingRiskLevel;
  riskScore: number;
  urlsFound: number;
  shortenedUrlCount: number;
  suspiciousUrlCount: number;
  urls: AnalyzedUrl[];
  messageSignals: PhishingSignal[];
  summary: string;
  evidenceNote: string;
  disclaimer: string;
  analyzedAt: string;
}

export type AuthCheckStatus =
  | 'pass'
  | 'fail'
  | 'softfail'
  | 'neutral'
  | 'none'
  | 'temperror'
  | 'permerror'
  | 'not_present';

export interface ParsedEmailAddress {
  raw: string;
  displayName: string;
  address: string;
  domain: string;
}

export interface HeaderAuthResult {
  protocol: 'SPF' | 'DKIM' | 'DMARC';
  status: AuthCheckStatus;
  detail: string;
  sourceHeader: string | null;
  alignedWithFrom: boolean | null;
  domain: string | null;
  selector?: string | null;
  policy?: string | null;
}

export interface HeaderFinding {
  code: string;
  severity: 'info' | 'low' | 'medium' | 'high';
  title: string;
  detail: string;
}

export interface RoutingHop {
  hopNumber: number;
  fromHost: string;
  byHost: string;
  timestamp: string;
  usesTls: boolean;
}

export interface HeaderSecurityAnalysis {
  provided: boolean;
  overallStatus:
    | 'No Headers Provided'
    | 'Passed & Aligned'
    | 'Incomplete Evidence'
    | 'Warnings Detected'
    | 'Authentication Failed';
  riskScore: number;
  summary: string;
  sender: {
    from: ParsedEmailAddress | null;
    replyTo: ParsedEmailAddress | null;
    returnPath: ParsedEmailAddress | null;
    senderHeader: ParsedEmailAddress | null;
    messageId: string | null;
    messageIdDomain: string | null;
    subject: string | null;
    date: string | null;
    to: string | null;
    originatingIp: string | null;
    mailer: string | null;
  };
  alignment: {
    replyToMatchesFrom: boolean | null;
    returnPathAligned: boolean | null;
    displayNameSpoofRisk: boolean;
    messageIdMatchesFrom: boolean | null;
  };
  authentication: {
    spf: HeaderAuthResult;
    dkim: HeaderAuthResult;
    dmarc: HeaderAuthResult;
  };
  routingHops: RoutingHop[];
  findings: HeaderFinding[];
  parsedHeaderCount: number;
  disclaimer: string;
  analyzedAt: string;
}

export interface PredictionResult {
  id?: string | number;
  subject: string;
  message: string;
  sourceType: MessageSourceType;
  classification: ClassificationLabel;
  confidenceScore: number;
  spamProbability: number;
  hamProbability: number;
  indicators: IndicatorTerm[];
  topContributors: IndicatorTerm[];
  normalizedPreview: string;
  tokenCount: number;
  matchedVocabularyCount: number;
  analyzedAt: string;
  savedToDatabase: boolean;
  persistenceNote?: string;
  explainability?: ExplainabilityBreakdown;
  phishing?: PhishingAssessment;
  headerAnalysis?: HeaderSecurityAnalysis | null;
}

export interface HistoryItem {
  id: string;
  subject: string;
  message: string;
  sourceType: MessageSourceType;
  classification: ClassificationLabel;
  confidenceScore: number;
  spamProbability: number;
  indicators: IndicatorTerm[];
  createdAt: string;
}

export interface NotificationPreferences {
  spamAlerts: boolean;
  weeklyDigest: boolean;
  highConfidenceOnly: boolean;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  createdAt: string;
}

export interface UserSettingsData {
  theme: AppTheme;
  notificationPreferences: NotificationPreferences;
  updatedAt: string;
}

export interface HealthStatus {
  status: string;
  service: string;
  modelLoaded: boolean;
  algorithm: string;
  dataset: string;
  databaseProvider: 'supabase';
  supabaseConfigured: boolean;
  supabaseClientConfigured: boolean;
  missingEnv: string[];
  capabilities?: {
    explainableAi: boolean;
    phishingDetection: boolean;
    headerSecurityAnalysis: boolean;
  };
  timestamp: string;
}

export interface AnalyticsSummary {
  totalAnalyzed: number;
  spamDetected: number;
  legitimateCount: number;
  spamPercentage: number;
  avgConfidence: number;
  avgSpamConfidence: number;
  emailCount: number;
  smsCount: number;
  dailyTrend: Array<{
    date: string;
    label: string;
    spam: number;
    legitimate: number;
    total: number;
  }>;
  distribution: Array<{
    name: string;
    value: number;
  }>;
  confidenceHistogram: Array<{
    range: string;
    spam: number;
    legitimate: number;
  }>;
  recentDetections: HistoryItem[];
}

export interface ModelMetricsReport {
  model_name: string;
  trained_at: string;
  dataset: {
    name: string;
    source_url: string;
    total_samples: number;
    unique_samples: number;
    duplicate_count: number;
    ham_count: number;
    spam_count: number;
    spam_ratio: number;
    train_size: number;
    test_size: number;
    split_ratio: string;
  };
  hyperparameters: {
    algorithm: string;
    alpha: number;
    min_df: number;
    max_features: number;
    ngram_range: [number, number];
    sublinear_tf: boolean;
    vocabulary_size: number;
    sklearn_joblib_exported: boolean;
  };
  metrics: {
    accuracy: number;
    precision: number;
    recall: number;
    f1_score: number;
    specificity: number;
    roc_auc: number;
    confusion_matrix: [[number, number], [number, number]];
    true_negatives: number;
    false_positives: number;
    false_negatives: number;
    true_positives: number;
    roc_curve: Array<{ fpr: number; tpr: number }>;
  };
  cross_validation: {
    folds: number;
    mean_accuracy: number;
    mean_f1: number;
    fold_results: Array<{
      fold: number;
      accuracy: number;
      precision: number;
      recall: number;
      f1_score: number;
    }>;
  };
  top_spam_features: Array<{ token: string; log_odds: number; idf: number }>;
  top_ham_features: Array<{ token: string; log_odds: number; idf: number }>;
  sample_test_messages: {
    spam: Array<{ label: string; text: string; source: string }>;
    ham: Array<{ label: string; text: string; source: string }>;
  };
}
