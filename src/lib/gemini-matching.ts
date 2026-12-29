import { GoogleGenAI } from '@google/genai';
import type { RankedMatch } from './matching.ts';

export interface GeminiCandidate {
  dentistId: string;
  specialty: string;
  location: string;
  isVerified: boolean;
  locumDailyRate: number;
  permanentMonthlyRate: number;
  equipment: string[];
  deterministicScore: number;
}

export interface GeminiJobContext {
  title: string;
  specialty: string;
  location: string;
  positionType: 'locum' | 'permanent';
  salaryMin: number;
  salaryMax: number;
  equipment: string[];
}

export interface GeminiUsageRecord {
  model: string;
  promptTokens: number | null;
  candidateTokens: number | null;
  latencyMs: number;
  attempts: number;
  fallbackUsed: boolean;
  error?: string;
}

export interface GeminiRankResult {
  matches: RankedMatch[];
  usage: GeminiUsageRecord;
}

const DEFAULT_TIMEOUT_MS = 8000;
const DEFAULT_RETRIES = 2;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function readGeminiConfig(): { apiKey: string; model: string } | null {
  const apiKey = process.env['GEMINI_API_KEY']?.trim();
  if (!apiKey) return null;
  return {
    apiKey,
    model: process.env['GEMINI_MODEL']?.trim() || 'gemini-2.5-flash',
  };
}

export function buildGeminiPrompt(job: GeminiJobContext, candidates: GeminiCandidate[]): string {
  return [
    'Rank dental practitioners for a Kenyan clinic job.',
    'Return JSON only: {"matches":[{"dentistId":"...","score":0.0,"rationale":"..."}]}',
    'Scores must be between 0 and 1. Use only the supplied fields. Do not invent licenses or phone numbers.',
    JSON.stringify({ job, candidates }),
  ].join('\n');
}

export function parseGeminiMatches(raw: string, fallback: RankedMatch[]): RankedMatch[] {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return fallback;
  const parsed = JSON.parse(raw.slice(start, end + 1)) as {
    matches?: Array<{ dentistId?: string; score?: number; rationale?: string }>;
  };
  if (!Array.isArray(parsed.matches) || parsed.matches.length === 0) return fallback;

  const allowed = new Set(fallback.map((item) => item.dentistId));
  const ranked = parsed.matches
    .filter((item) => item.dentistId && allowed.has(item.dentistId))
    .map((item) => ({
      dentistId: item.dentistId!,
      score: Math.max(0, Math.min(1, Number(item.score) || 0)),
      rank: 0,
      rationale: (item.rationale || 'Gemini ranking').slice(0, 400),
    }))
    .sort((a, b) => b.score - a.score || a.dentistId.localeCompare(b.dentistId))
    .map((item, index) => ({ ...item, rank: index + 1 }));

  return ranked.length > 0 ? ranked : fallback;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Gemini request timed out.')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function rankWithGemini(params: {
  job: GeminiJobContext;
  candidates: GeminiCandidate[];
  fallback: RankedMatch[];
  timeoutMs?: number;
  retries?: number;
  generate?: (prompt: string, model: string) => Promise<{
    text: string;
    promptTokens?: number | null;
    candidateTokens?: number | null;
  }>;
}): Promise<GeminiRankResult> {
  const config = readGeminiConfig();
  const model = config?.model || process.env['GEMINI_MODEL'] || 'gemini-2.5-flash';
  const timeoutMs = params.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const retries = params.retries ?? DEFAULT_RETRIES;
  const started = Date.now();

  if (!config && !params.generate) {
    return {
      matches: params.fallback,
      usage: {
        model,
        promptTokens: null,
        candidateTokens: null,
        latencyMs: Date.now() - started,
        attempts: 0,
        fallbackUsed: true,
        error: 'GEMINI_API_KEY is not configured.',
      },
    };
  }

  const generate =
    params.generate ||
    (async (prompt: string, modelName: string) => {
      const ai = new GoogleGenAI({ apiKey: config!.apiKey });
      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
      });
      return {
        text: response.text || '',
        promptTokens: response.usageMetadata?.promptTokenCount ?? null,
        candidateTokens: response.usageMetadata?.candidatesTokenCount ?? null,
      };
    });

  let lastError = 'Gemini ranking failed.';
  for (let attempt = 1; attempt <= retries + 1; attempt += 1) {
    try {
      const result = await withTimeout(
        generate(buildGeminiPrompt(params.job, params.candidates), model),
        timeoutMs
      );
      return {
        matches: parseGeminiMatches(result.text, params.fallback),
        usage: {
          model,
          promptTokens: result.promptTokens ?? null,
          candidateTokens: result.candidateTokens ?? null,
          latencyMs: Date.now() - started,
          attempts: attempt,
          fallbackUsed: false,
        },
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Gemini ranking failed.';
      if (attempt <= retries) {
        await sleep(250 * attempt);
      }
    }
  }

  return {
    matches: params.fallback,
    usage: {
      model,
      promptTokens: null,
      candidateTokens: null,
      latencyMs: Date.now() - started,
      attempts: retries + 1,
      fallbackUsed: true,
      error: lastError,
    },
  };
}
