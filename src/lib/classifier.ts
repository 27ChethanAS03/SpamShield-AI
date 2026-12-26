import fs from 'node:fs';
import path from 'node:path';
import type {
  ExplainabilityBreakdown,
  IndicatorTerm,
  MessageSourceType,
  ModelMetricsReport,
  PredictionResult,
} from './types.ts';

interface ModelArtifacts extends ModelMetricsReport {
  stop_words: string[];
  vocab: Record<string, number>;
  idf: number[];
  class_log_prior: [number, number];
  feature_log_prob: [number[], number[]];
  class_counts: [number, number];
}

const URL_RE = /(https?:\/\/\S+|www\.\S+)/gi;
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const CURRENCY_RE = /(?:[$£€]\s*\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?\s*(?:gbp|usd|eur|pounds?))/gi;
const PHONE_RE = /\b(?:\+?\d[\d\s\-()]{6,}\d)\b/g;
const NUMBER_RE = /\b\d+(?:[.,]\d+)?\b/g;
const TOKEN_RE = /[a-z]+(?:token)|[a-z]{2,}/g;

const SEMANTIC_LABELS: Record<string, string> = {
  currencytoken: 'currency amount',
  urltoken: 'embedded URL',
  phonetoken: 'phone number',
  emailtoken: 'email address',
  numtoken: 'numeric sequence',
  exclamtoken: 'repeated exclamation marks',
};

let cachedArtifacts: ModelArtifacts | null = null;
let cachedReport: ModelMetricsReport | null = null;
let cachedStopWords: Set<string> | null = null;
let cachedInvVocab: string[] | null = null;

function loadArtifacts(): ModelArtifacts {
  if (cachedArtifacts) {
    return cachedArtifacts;
  }
  const artifactsPath = path.join(process.cwd(), 'ml', 'model_artifacts.json');
  const raw = fs.readFileSync(artifactsPath, 'utf-8');
  const parsed = JSON.parse(raw) as ModelArtifacts;
  cachedArtifacts = parsed;
  cachedStopWords = new Set(parsed.stop_words);
  const inv: string[] = new Array(parsed.idf.length);
  for (const [tok, idx] of Object.entries(parsed.vocab)) {
    inv[idx] = tok;
  }
  cachedInvVocab = inv;
  return parsed;
}

export function getModelReport(): ModelMetricsReport {
  if (cachedReport) {
    return cachedReport;
  }
  const reportPath = path.join(process.cwd(), 'ml', 'evaluation_report.json');
  const raw = fs.readFileSync(reportPath, 'utf-8');
  cachedReport = JSON.parse(raw) as ModelMetricsReport;
  return cachedReport;
}

export function formatReadableTerm(term: string): string {
  return term
    .split(' ')
    .map((part) => SEMANTIC_LABELS[part] ?? part)
    .join(' + ');
}

function isSemanticTerm(term: string): boolean {
  return Object.keys(SEMANTIC_LABELS).some((token) => term.includes(token));
}

/**
 * Exact mirror of ml/preprocess.py normalize_text() so runtime inference
 * matches the trained Python TF-IDF + MultinomialNB model mathematically.
 */
export function normalizeText(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(URL_RE, ' urltoken ')
    .replace(EMAIL_RE, ' emailtoken ')
    .replace(CURRENCY_RE, ' currencytoken ')
    .replace(PHONE_RE, ' phonetoken ')
    .replace(/!{2,}/g, ' exclamtoken ')
    .replace(NUMBER_RE, ' numtoken ')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(text: string, stopWords: Set<string>): { tokens: string[]; normalized: string } {
  const normalized = normalizeText(text);
  const matches = normalized.match(TOKEN_RE) ?? [];
  const rawTokens = matches.filter((tok) => !stopWords.has(tok) && tok.length >= 2);
  const features = [...rawTokens];
  for (let i = 0; i < rawTokens.length - 1; i += 1) {
    features.push(`${rawTokens[i]} ${rawTokens[i + 1]}`);
  }
  return { tokens: features, normalized };
}

function buildExplainability(params: {
  basePriorLogOdds: number;
  finalLogOdds: number;
  isSpam: boolean;
  pSpam: number;
  pHam: number;
  matchedVocabCount: number;
  contributors: IndicatorTerm[];
}): ExplainabilityBreakdown {
  const baseSpamPriorPct = Number(((1 / (1 + Math.exp(-params.basePriorLogOdds))) * 100).toFixed(2));
  let totalSpamShift = 0;
  let totalLegitimateShift = 0;

  for (const c of params.contributors) {
    if (c.weight > 0) totalSpamShift += c.weight;
    else totalLegitimateShift += c.weight;
  }

  const wordContributors = params.contributors
    .filter((c) => !c.term.includes(' ') && !isSemanticTerm(c.term))
    .slice(0, 10);
  const phraseContributors = params.contributors
    .filter((c) => c.term.includes(' '))
    .slice(0, 8);
  const semanticTokens = params.contributors
    .filter((c) => isSemanticTerm(c.term) && !c.term.includes(' '))
    .slice(0, 6);

  const topSpam = params.contributors.filter((c) => c.weight > 0).slice(0, 4);
  const topHam = params.contributors.filter((c) => c.weight < 0).slice(0, 4);

  const decisionFactors: string[] = [
    `The classifier starts from the UCI corpus baseline prior (${baseSpamPriorPct}% spam / ${(100 - baseSpamPriorPct).toFixed(2)}% legitimate, log-odds ${params.basePriorLogOdds.toFixed(2)}).`,
  ];

  if (params.matchedVocabCount === 0) {
    decisionFactors.push(
      'Zero extracted words or phrases matched the 4,500-term trained vocabulary, so the prediction relied solely on the baseline class prior.',
    );
  } else {
    decisionFactors.push(
      `${params.matchedVocabCount} unique vocabulary feature(s) matched the trained model, shifting total log-odds by ${totalSpamShift >= 0 ? `+${totalSpamShift.toFixed(2)}` : totalSpamShift.toFixed(2)} toward spam and ${totalLegitimateShift.toFixed(2)} toward legitimate.`,
    );
  }

  if (topSpam.length > 0) {
    decisionFactors.push(
      `Strongest spam-pushing features: ${topSpam
        .map((t) => `"${formatReadableTerm(t.term)}" (+${t.weight.toFixed(2)})`)
        .join(', ')}.`,
    );
  }
  if (topHam.length > 0) {
    decisionFactors.push(
      `Strongest legitimate-pushing features: ${topHam
        .map((t) => `"${formatReadableTerm(t.term)}" (${t.weight.toFixed(2)})`)
        .join(', ')}.`,
    );
  }
  if (phraseContributors.length > 0) {
    decisionFactors.push(
      `Multi-word phrase patterns (bigrams) contributed directly, led by "${formatReadableTerm(phraseContributors[0].term)}" (${phraseContributors[0].weight > 0 ? '+' : ''}${phraseContributors[0].weight.toFixed(2)}).`,
    );
  }

  const netProb = params.isSpam ? params.pSpam * 100 : params.pHam * 100;
  let summaryText: string;
  if (params.matchedVocabCount === 0) {
    summaryText = `Classified as ${params.isSpam ? 'SPAM' : 'NOT SPAM'} (${netProb.toFixed(1)}%) based on the dataset baseline prior because no terms overlapped with the trained vocabulary.`;
  } else if (params.isSpam) {
    const names = topSpam.slice(0, 3).map((t) => `"${formatReadableTerm(t.term)}"`).join(', ');
    summaryText = `Classified as SPAM (${netProb.toFixed(1)}% confidence) because spam-weighted terms (${names || 'matched patterns'}) pushed the log-odds score from ${params.basePriorLogOdds.toFixed(2)} to +${params.finalLogOdds.toFixed(2)}, crossing the decision boundary of 0.00.`;
  } else {
    const names = topHam.slice(0, 3).map((t) => `"${formatReadableTerm(t.term)}"`).join(', ');
    summaryText = names
      ? `Classified as NOT SPAM (${netProb.toFixed(1)}% confidence) because legitimate-weighted terms (${names}) and the baseline prior kept the final log-odds at ${params.finalLogOdds.toFixed(2)}, below the spam threshold of 0.00.`
      : `Classified as NOT SPAM (${netProb.toFixed(1)}% confidence) because matched spam-leaning terms (+${totalSpamShift.toFixed(2)}) were not strong enough to overcome the baseline legitimate prior (${params.basePriorLogOdds.toFixed(2)}), leaving final log-odds at ${params.finalLogOdds.toFixed(2)}.`;
  }

  const highlightedTokens = params.contributors
    .filter((c) => !isSemanticTerm(c.term) && Math.abs(c.weight) >= 0.04)
    .slice(0, 24)
    .map((c) => ({
      term: c.term,
      direction: c.direction,
      weight: c.weight,
    }));

  return {
    basePriorLogOdds: Number(params.basePriorLogOdds.toFixed(4)),
    baseSpamPriorPct,
    totalSpamShift: Number(totalSpamShift.toFixed(4)),
    totalLegitimateShift: Number(totalLegitimateShift.toFixed(4)),
    finalLogOdds: Number(params.finalLogOdds.toFixed(4)),
    wordContributors,
    phraseContributors,
    semanticTokens,
    summaryText,
    decisionFactors,
    highlightedTokens,
  };
}

export function classifyMessage(params: {
  subject?: string;
  message: string;
  sourceType: MessageSourceType;
  savedToDatabase?: boolean;
  id?: string | number;
}): PredictionResult {
  const model = loadArtifacts();
  const stopWords = cachedStopWords!;
  const invVocab = cachedInvVocab!;
  const subject = (params.subject ?? '').trim();
  const message = params.message.trim();
  const combined = subject ? `${subject} ${message}` : message;

  const { tokens, normalized } = tokenize(combined, stopWords);
  const tfLocal = new Map<number, number>();
  for (const tok of tokens) {
    const idx = model.vocab[tok];
    if (idx !== undefined) {
      tfLocal.set(idx, (tfLocal.get(idx) ?? 0) + 1);
    }
  }

  const sublinear = model.hyperparameters.sublinear_tf;
  const basePriorLogOdds = model.class_log_prior[1] - model.class_log_prior[0];
  let logHam = model.class_log_prior[0];
  let logSpam = model.class_log_prior[1];
  const contributors: IndicatorTerm[] = [];

  if (tfLocal.size > 0) {
    const weighted: Array<[number, number, number]> = [];
    let normSq = 0;
    for (const [idx, count] of tfLocal.entries()) {
      const tfVal = sublinear ? 1 + Math.log(count) : count;
      const val = tfVal * model.idf[idx];
      weighted.push([idx, val, count]);
      normSq += val * val;
    }
    const norm = Math.sqrt(normSq);
    if (norm > 0) {
      for (const [idx, val, count] of weighted) {
        const xi = val / norm;
        const cHam = xi * model.feature_log_prob[0][idx];
        const cSpam = xi * model.feature_log_prob[1][idx];
        logHam += cHam;
        logSpam += cSpam;
        const delta = cSpam - cHam;
        contributors.push({
          term: invVocab[idx],
          weight: Number(delta.toFixed(4)),
          direction: delta > 0 ? 'spam' : 'legitimate',
          count,
        });
      }
    }
  }

  const finalLogOdds = logSpam - logHam;
  const maxLog = Math.max(logHam, logSpam);
  const expHam = Math.exp(logHam - maxLog);
  const expSpam = Math.exp(logSpam - maxLog);
  const sumExp = expHam + expSpam;
  const pHam = expHam / sumExp;
  const pSpam = expSpam / sumExp;
  const isSpam = pSpam >= 0.5;

  contributors.sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight) || a.term.localeCompare(b.term));
  const spamIndicators = contributors.filter((c) => c.weight > 0).slice(0, 10);

  const explainability = buildExplainability({
    basePriorLogOdds,
    finalLogOdds,
    isSpam,
    pSpam,
    pHam,
    matchedVocabCount: tfLocal.size,
    contributors,
  });

  return {
    id: params.id,
    subject,
    message,
    sourceType: params.sourceType,
    classification: isSpam ? 'SPAM' : 'NOT SPAM',
    confidenceScore: Number(((isSpam ? pSpam : pHam) * 100).toFixed(2)),
    spamProbability: Number((pSpam * 100).toFixed(2)),
    hamProbability: Number((pHam * 100).toFixed(2)),
    indicators: spamIndicators,
    topContributors: contributors.slice(0, 14),
    normalizedPreview: normalized.slice(0, 260),
    tokenCount: tokens.length,
    matchedVocabularyCount: tfLocal.size,
    analyzedAt: new Date().toISOString(),
    savedToDatabase: Boolean(params.savedToDatabase),
    explainability,
  };
}

export function isModelReady(): boolean {
  try {
    loadArtifacts();
    return true;
  } catch {
    return false;
  }
}
