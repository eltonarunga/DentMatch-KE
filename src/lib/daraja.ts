import crypto from 'node:crypto';

export interface DarajaConfig {
  consumerKey: string;
  consumerSecret: string;
  passkey: string;
  shortcode: string;
  callbackUrl: string;
  env: 'sandbox' | 'production';
}

export function readDarajaConfig(): DarajaConfig | null {
  const consumerKey = process.env['SAFARICOM_CONSUMER_KEY']?.trim();
  const consumerSecret = process.env['SAFARICOM_CONSUMER_SECRET']?.trim();
  const passkey = process.env['SAFARICOM_PASSKEY']?.trim();
  const shortcode = process.env['SAFARICOM_SHORTCODE']?.trim();
  const callbackUrl = process.env['SAFARICOM_CALLBACK_URL']?.trim();
  if (!consumerKey || !consumerSecret || !passkey || !shortcode || !callbackUrl) {
    return null;
  }
  return {
    consumerKey,
    consumerSecret,
    passkey,
    shortcode,
    callbackUrl,
    env: process.env['SAFARICOM_ENV'] === 'production' ? 'production' : 'sandbox',
  };
}

export function darajaBaseUrl(env: DarajaConfig['env']): string {
  return env === 'production'
    ? 'https://api.safaricom.co.ke'
    : 'https://sandbox.safaricom.co.ke';
}

export function buildStkPassword(shortcode: string, passkey: string, timestamp: string): string {
  return Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');
}

export function darajaTimestamp(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  );
}

export function toDarajaMsisdn(phone: string): string {
  return phone.replace(/^\+/, '');
}

export function hashCallbackPayload(payload: unknown): string {
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

async function fetchDarajaToken(config: DarajaConfig): Promise<string> {
  const auth = Buffer.from(`${config.consumerKey}:${config.consumerSecret}`).toString('base64');
  const response = await fetch(
    `${darajaBaseUrl(config.env)}/oauth/v1/generate?grant_type=client_credentials`,
    {
      headers: { Authorization: `Basic ${auth}` },
    }
  );
  if (!response.ok) {
    throw new Error('Unable to authenticate with Safaricom Daraja.');
  }
  const body = (await response.json()) as { access_token?: string };
  if (!body.access_token) {
    throw new Error('Daraja authentication response did not include an access token.');
  }
  return body.access_token;
}

export async function initiateDarajaStkPush(params: {
  config: DarajaConfig;
  phone: string;
  amount: number;
  accountReference: string;
}): Promise<{ merchantRequestId: string; checkoutRequestId: string; customerMessage: string }> {
  const timestamp = darajaTimestamp();
  const token = await fetchDarajaToken(params.config);
  const response = await fetch(
    `${darajaBaseUrl(params.config.env)}/mpesa/stkpush/v1/processrequest`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        BusinessShortCode: params.config.shortcode,
        Password: buildStkPassword(params.config.shortcode, params.config.passkey, timestamp),
        Timestamp: timestamp,
        TransactionType: 'CustomerPayBillOnline',
        Amount: params.amount,
        PartyA: toDarajaMsisdn(params.phone),
        PartyB: params.config.shortcode,
        PhoneNumber: toDarajaMsisdn(params.phone),
        CallBackURL: params.config.callbackUrl,
        AccountReference: params.accountReference.slice(0, 12),
        TransactionDesc: 'DentMatch escrow',
      }),
    }
  );

  const body = (await response.json()) as {
    MerchantRequestID?: string;
    CheckoutRequestID?: string;
    CustomerMessage?: string;
    errorMessage?: string;
  };
  if (!response.ok || !body.CheckoutRequestID || !body.MerchantRequestID) {
    throw new Error(body.errorMessage || 'Daraja STK Push request failed.');
  }
  return {
    merchantRequestId: body.MerchantRequestID,
    checkoutRequestId: body.CheckoutRequestID,
    customerMessage: body.CustomerMessage || 'STK push sent.',
  };
}

export async function queryDarajaStkStatus(params: {
  config: DarajaConfig;
  checkoutRequestId: string;
}): Promise<{ resultCode: string; resultDesc: string }> {
  const timestamp = darajaTimestamp();
  const token = await fetchDarajaToken(params.config);
  const response = await fetch(
    `${darajaBaseUrl(params.config.env)}/mpesa/stkpushquery/v1/query`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        BusinessShortCode: params.config.shortcode,
        Password: buildStkPassword(params.config.shortcode, params.config.passkey, timestamp),
        Timestamp: timestamp,
        CheckoutRequestID: params.checkoutRequestId,
      }),
    }
  );
  const body = (await response.json()) as { ResultCode?: string | number; ResultDesc?: string };
  if (!response.ok) {
    throw new Error('Daraja STK query failed.');
  }
  return {
    resultCode: String(body.ResultCode ?? ''),
    resultDesc: body.ResultDesc || 'Query completed.',
  };
}
