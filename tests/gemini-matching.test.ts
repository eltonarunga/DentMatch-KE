import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseGeminiMatches, rankWithGemini } from '../src/lib/gemini-matching.ts';

const fallback = [
  { dentistId: 'dentist-a', score: 0.8, rank: 1, rationale: 'deterministic' },
  { dentistId: 'dentist-b', score: 0.4, rank: 2, rationale: 'deterministic' },
];

describe('Gemini matching helpers', () => {
  it('parses ranked Gemini JSON and ignores unknown dentist ids', () => {
    const ranked = parseGeminiMatches(
      '{"matches":[{"dentistId":"dentist-b","score":0.91,"rationale":"better fit"},{"dentistId":"unknown","score":0.99,"rationale":"nope"}]}',
      fallback
    );
    assert.equal(ranked[0]?.dentistId, 'dentist-b');
    assert.equal(ranked.length, 1);
  });

  it('retries failed Gemini calls and falls back to deterministic ranking', async () => {
    let attempts = 0;
    const result = await rankWithGemini({
      job: {
        title: 'Weekend locum',
        specialty: 'General Dentistry',
        location: 'Nairobi',
        positionType: 'locum',
        salaryMin: 14000,
        salaryMax: 18000,
        equipment: [],
      },
      candidates: [],
      fallback,
      timeoutMs: 50,
      retries: 1,
      generate: async () => {
        attempts += 1;
        throw new Error('temporary Gemini outage');
      },
    });

    assert.equal(attempts, 2);
    assert.equal(result.usage.fallbackUsed, true);
    assert.deepEqual(result.matches, fallback);
  });
});
