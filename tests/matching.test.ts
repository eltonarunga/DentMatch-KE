import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { rankDentistsForJob } from '../src/lib/matching.ts';
import { buildStkPassword, hashCallbackPayload, toDarajaMsisdn } from '../src/lib/daraja.ts';

describe('Deterministic reverse matching', () => {
  it('ranks a verified local specialist above an unrelated profile', () => {
    const ranked = rankDentistsForJob(
      [
        {
          id: 'dentist-a',
          specialty: 'General Dentistry',
          location: 'Nairobi',
          isVerified: true,
          isVisible: true,
          status: 'Available',
          locumDailyRate: 15000,
          permanentMonthlyRate: 240000,
          equipment: ['Digital X-Ray (RVG)'],
          rating: 4.9,
        },
        {
          id: 'dentist-b',
          specialty: 'Orthodontics',
          location: 'Mombasa',
          isVerified: false,
          isVisible: true,
          status: 'Off-Duty',
          locumDailyRate: 22000,
          permanentMonthlyRate: 300000,
          equipment: [],
          rating: 4.2,
        },
      ],
      {
        specialty: 'General Dentistry',
        location: 'Nairobi',
        positionType: 'locum',
        salaryMin: 14000,
        salaryMax: 18000,
        equipment: ['Digital X-Ray (RVG)'],
      }
    );

    assert.equal(ranked[0]?.dentistId, 'dentist-a');
    assert.equal(ranked[0]?.rank, 1);
    assert.ok((ranked[0]?.score || 0) > (ranked[1]?.score || 0));
  });
});

describe('Daraja helpers', () => {
  it('builds a stable STK password and callback hash', () => {
    const password = buildStkPassword('174379', 'passkey', '20261229120000');
    assert.equal(password, Buffer.from('174379passkey20261229120000').toString('base64'));
    assert.equal(toDarajaMsisdn('+254712000002'), '254712000002');
    assert.equal(
      hashCallbackPayload({ Body: { stkCallback: { CheckoutRequestID: 'ws_CO_1' } } }),
      hashCallbackPayload({ Body: { stkCallback: { CheckoutRequestID: 'ws_CO_1' } } })
    );
  });
});
