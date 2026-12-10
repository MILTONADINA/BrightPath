import axios from 'axios';
import { providerAxios } from '../common/provider-http-deadline.helper';
import {
  MpesaDefinitiveRejectionError,
  MpesaProviderOutcomeUnknownError,
  MpesaRequestNotSentError,
  type MpesaStkResponse,
} from '../financial/financial-mpesa-initiation.helper';

export {
  MpesaDefinitiveRejectionError,
  MpesaProviderOutcomeUnknownError,
  MpesaRequestNotSentError,
} from '../financial/financial-mpesa-initiation.helper';

const pad = (n: number) => String(n).padStart(2, '0');
const MPESA_TOKEN_TIMEOUT_MS = 10000;
const MPESA_STK_TIMEOUT_MS = 15000;
const mpesaTimestamp = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
};

/**
 * R77: M-Pesa STK-push HTTP exchange (OAuth token -> processrequest), extracted
 * from FinanceGatewayPaymentsService (Q-10 god-file limit). Behaviour-preserving:
 * INV-CONC-002: token acquisition is provably before the money-moving request,
 * while any failure after the STK POST begins is classified conservatively.
 * A no-response timeout may mean Daraja accepted the prompt, so callers retain
 * the durable provisional payment instead of releasing its retry barrier.
 */
export async function raiseMpesaStkPush(
  cfg: {
    is_sandbox?: unknown;
    consumer_key?: unknown;
    consumer_secret?: unknown;
    business_shortcode?: unknown;
    passkey?: unknown;
    callback_url?: unknown;
  },
  dto: {
    invoiceId: string;
    phoneNumber: string;
    amount: number; // justified: whole-KES safe integer validated by initiateMpesa.
  },
  nowMs: number,
): Promise<MpesaStkResponse> {
  const base = cfg.is_sandbox
    ? 'https://sandbox.safaricom.co.ke'
    : 'https://api.safaricom.co.ke';
  const auth = Buffer.from(
    `${cfg.consumer_key as string}:${cfg.consumer_secret as string}`,
  ).toString('base64');
  let tokenRes;
  try {
    tokenRes = await providerAxios.get(
      `${base}/oauth/v1/generate?grant_type=client_credentials`,
      {
        headers: { Authorization: `Basic ${auth}` },
        timeout: MPESA_TOKEN_TIMEOUT_MS,
      },
    );
  } catch (error) {
    throw new MpesaRequestNotSentError(
      (error as Error)?.message ?? String(error),
    );
  }
  const token = (tokenRes.data as { access_token: string }).access_token;
  const ts = mpesaTimestamp(nowMs);
  const shortcode = cfg.business_shortcode as string;
  const password = Buffer.from(
    `${shortcode}${cfg.passkey as string}${ts}`,
  ).toString('base64');
  let res;
  try {
    res = await providerAxios.post(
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
        CallBackURL: cfg.callback_url as string,
        AccountReference: dto.invoiceId,
        TransactionDesc: 'Fee payment',
      },
      {
        headers: { Authorization: `Bearer ${token}` },
        timeout: MPESA_STK_TIMEOUT_MS,
      },
    );
  } catch (error) {
    const detail = (error as Error)?.message ?? String(error);
    if (axios.isAxiosError(error) && error.response) {
      const status = error.response.status;
      if (status >= 400 && status < 500) {
        throw new MpesaDefinitiveRejectionError(detail);
      }
    }
    throw new MpesaProviderOutcomeUnknownError(detail);
  }
  const data = res.data as Partial<MpesaStkResponse>;
  if (data.ResponseCode !== undefined && data.ResponseCode !== '0') {
    throw new MpesaDefinitiveRejectionError(
      data.ResponseDescription ?? 'M-Pesa rejected the STK request',
    );
  }
  if (!data.CheckoutRequestID) {
    throw new MpesaProviderOutcomeUnknownError(
      'Daraja returned no CheckoutRequestID after the STK request',
    );
  }
  return {
    MerchantRequestID: data.MerchantRequestID ?? '',
    CheckoutRequestID: data.CheckoutRequestID,
    ResponseCode: data.ResponseCode ?? '0',
    ResponseDescription: data.ResponseDescription ?? '',
    CustomerMessage: data.CustomerMessage ?? '',
  };
}
