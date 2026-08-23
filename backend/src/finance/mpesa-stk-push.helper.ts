import axios from 'axios';

const pad = (n: number) => String(n).padStart(2, '0');
const mpesaTimestamp = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
};

/**
 * R77: M-Pesa STK-push HTTP exchange (OAuth token -> processrequest), extracted
 * from FinanceGatewayPaymentsService (Q-10 god-file limit). Behaviour-preserving:
 * the caller keeps the surrounding try/catch + Phase-1 logging and maps any throw
 * to its existing `failed` return. Returns the CheckoutRequestID ('' if absent).
 */
export async function raiseMpesaStkPush(
  cfg: {
    is_sandbox?: unknown;
    consumer_key?: unknown;
    consumer_secret?: unknown;
    business_shortcode?: unknown;
    passkey?: unknown;
  },
  dto: {
    invoiceId: string;
    phoneNumber: string;
    amount: number; // justified: whole-KES safe integer validated by initiateMpesa.
  },
  nowMs: number,
): Promise<string> {
  const base = cfg.is_sandbox
    ? 'https://sandbox.safaricom.co.ke'
    : 'https://api.safaricom.co.ke';
  const auth = Buffer.from(
    `${cfg.consumer_key as string}:${cfg.consumer_secret as string}`,
  ).toString('base64');
  const tokenRes = await axios.get(
    `${base}/oauth/v1/generate?grant_type=client_credentials`,
    { headers: { Authorization: `Basic ${auth}` }, timeout: 10000 },
  );
  const token = (tokenRes.data as { access_token: string }).access_token;
  const ts = mpesaTimestamp(nowMs);
  const shortcode = cfg.business_shortcode as string;
  const password = Buffer.from(
    `${shortcode}${cfg.passkey as string}${ts}`,
  ).toString('base64');
  const res = await axios.post(
    `${base}/mpesa/stkpush/v1/processrequest`,
    {
      BusinessShortCode: shortcode,
      Password: password,
      Timestamp: ts,
      TransactionType: 'CustomerPayBillOnline',
      Amount: dto.amount,
      PartyA: dto.phoneNumber,
      PartyB: shortcode,
      PhoneNumber: dto.phoneNumber,
      CallBackURL: process.env.MPESA_CALLBACK_URL ?? '',
      AccountReference: dto.invoiceId,
      TransactionDesc: 'Fee payment',
    },
    { headers: { Authorization: `Bearer ${token}` }, timeout: 15000 },
  );
  return (res.data as { CheckoutRequestID?: string }).CheckoutRequestID ?? '';
}
