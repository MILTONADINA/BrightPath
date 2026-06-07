import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Hard ceiling on every outbound provider call. Without it a hung gateway
 * socket would stall a reconciliation-cleanup batch indefinitely; on timeout
 * fetch rejects with a TimeoutError that queryProviderStatus maps to 'unknown'.
 */
const PROVIDER_TIMEOUT_MS = 8000;

@Injectable()
export class PaymentProviderQueryService {
  private readonly logger = new Logger(PaymentProviderQueryService.name);

  constructor(private readonly config: ConfigService) {}

  async queryProviderStatus(
    method: string | null,
    reference: string | null,
  ): Promise<'completed' | 'failed' | 'pending' | 'unknown'> {
    if (!reference) return 'unknown';
    const m = (method || '').toLowerCase();

    try {
      if (m.includes('mpesa') || m.includes('m-pesa')) {
        return await this.queryMpesaStatus(reference);
      }
      if (m.includes('mtn') || m.includes('momo')) {
        return await this.queryMtnStatus(reference);
      }
      if (m.includes('airtel')) {
        return await this.queryAirtelStatus(reference);
      }
    } catch (e) {
      this.logger.warn(
        `Provider status query failed for ${m}/${reference}: ${String(e)}`,
      );
    }

    return 'unknown';
  }

  async queryMpesaStatus(
    checkoutRequestId: string,
  ): Promise<'completed' | 'failed' | 'pending' | 'unknown'> {
    const consumerKey = this.config.get<string>('MPESA_CONSUMER_KEY');
    const consumerSecret = this.config.get<string>('MPESA_CONSUMER_SECRET');
    const env = this.config.get<string>('MPESA_ENVIRONMENT', 'sandbox');
    if (!consumerKey || !consumerSecret) return 'unknown';

    const baseUrl =
      env === 'production'
        ? 'https://api.safaricom.co.ke'
        : 'https://sandbox.safaricom.co.ke';

    const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString(
      'base64',
    );
    const tokenRes = await fetch(
      `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
      {
        headers: { Authorization: `Basic ${auth}` },
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      },
    );
    const { access_token } = (await tokenRes.json()) as {
      access_token: string;
    };

    const shortcode = this.config.get<string>('MPESA_SHORTCODE', '174379');
    const passkey = this.config.get<string>('MPESA_PASSKEY', '');
    const timestamp = new Date()
      .toISOString()
      .replace(/[-T:.Z]/g, '')
      .slice(0, 14);
    const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString(
      'base64',
    );

    const res = await fetch(`${baseUrl}/mpesa/stkpushquery/v1/query`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: timestamp,
        CheckoutRequestID: checkoutRequestId,
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
    const data = (await res.json()) as { ResultCode?: string | number };
    const code = String(data.ResultCode ?? '');
    if (code === '0') return 'completed';
    if (code === '1032' || code === '1037') return 'failed';
    return 'pending';
  }

  async queryMtnStatus(
    referenceId: string,
  ): Promise<'completed' | 'failed' | 'pending' | 'unknown'> {
    const subscriptionKey = this.config.get<string>(
      'MTN_COLLECTION_SUBSCRIPTION_KEY',
    );
    const env = this.config.get<string>('MTN_TARGET_ENVIRONMENT', 'sandbox');
    if (!subscriptionKey) return 'unknown';

    const baseUrl =
      env === 'production'
        ? 'https://proxy.momoapi.mtn.com'
        : 'https://sandbox.momodeveloper.mtn.com';

    const res = await fetch(
      `${baseUrl}/collection/v1_0/requesttopay/${referenceId}`,
      {
        headers: {
          'Ocp-Apim-Subscription-Key': subscriptionKey,
          'X-Target-Environment': env,
        },
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      },
    );
    const data = (await res.json()) as { status?: string };
    if (data.status === 'SUCCESSFUL') return 'completed';
    if (data.status === 'FAILED') return 'failed';
    return 'pending';
  }

  async queryAirtelStatus(
    transactionId: string,
  ): Promise<'completed' | 'failed' | 'pending' | 'unknown'> {
    const clientId = this.config.get<string>('AIRTEL_CLIENT_ID');
    const clientSecret = this.config.get<string>('AIRTEL_CLIENT_SECRET');
    const env = this.config.get<string>('AIRTEL_ENVIRONMENT', 'sandbox');
    if (!clientId || !clientSecret) return 'unknown';

    const baseUrl =
      env === 'production'
        ? 'https://openapi.airtel.africa'
        : 'https://openapiuat.airtel.africa';

    const tokenRes = await fetch(`${baseUrl}/auth/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'client_credentials',
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
    const { access_token } = (await tokenRes.json()) as {
      access_token: string;
    };

    const res = await fetch(
      `${baseUrl}/merchant/v1/payments/${transactionId}`,
      {
        headers: {
          Authorization: `Bearer ${access_token}`,
          'X-Country': 'KE',
          'X-Currency': 'KES',
        },
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      },
    );
    const data = (await res.json()) as {
      data?: { transaction?: { status?: string } };
    };
    const status = data.data?.transaction?.status?.toUpperCase();
    if (status === 'TS' || status === 'SUCCESS') return 'completed';
    if (status === 'TF' || status === 'FAILED') return 'failed';
    return 'pending';
  }
}
