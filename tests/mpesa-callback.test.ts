import 'dotenv/config';
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { migrate } from '../src/db/migrate.ts';
import { seedSyntheticData } from '../src/db/seed.ts';
import { applyMpesaCallback, createMpesaTransaction } from '../src/db/queries.ts';
import { getPool } from '../src/db/index.ts';
import { hashCallbackPayload } from '../src/lib/daraja.ts';

const databaseUrl = process.env['DATABASE_URL'];
const describeDb = databaseUrl ? describe : describe.skip;

describeDb('M-Pesa callback idempotency', () => {
  before(async () => {
    await migrate();
    await seedSyntheticData();
  });

  it('applies a successful callback once and ignores a duplicate payload', async () => {
    const tx = await createMpesaTransaction({
      clinicId: 'clinic-seed-1',
      phone: '+254712000002',
      amount: 15000,
    });

    const payload = {
      Body: {
        stkCallback: {
          CheckoutRequestID: tx.checkoutRequestId,
          ResultCode: 0,
        },
      },
    };
    const payloadHash = hashCallbackPayload(payload);

    const first = await applyMpesaCallback({
      checkoutRequestId: tx.checkoutRequestId,
      resultCode: 0,
      receiptNumber: 'SLKTESTRECEIPT1',
      payloadHash,
    });
    const second = await applyMpesaCallback({
      checkoutRequestId: tx.checkoutRequestId,
      resultCode: 0,
      receiptNumber: 'SLKTESTRECEIPT1',
      payloadHash,
    });

    assert.equal(first.updated, true);
    assert.equal(second.duplicate, true);

    const stored = await getPool().query(
      `SELECT transaction_status, mpesa_receipt_number FROM mpesa_transactions WHERE checkout_request_id = $1`,
      [tx.checkoutRequestId]
    );
    assert.equal(stored.rows[0]?.transaction_status, 'Completed');
    assert.equal(stored.rows[0]?.mpesa_receipt_number, 'SLKTESTRECEIPT1');
  });
});
