import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { IntegrationsCredentialsService } from './integrations-credentials.service';
import { IntegrationsMessagingTestService } from './integrations-messaging-test.service';

type TestResult = {
  // envelope: intentional 200 — every success:false in this file is a
  // connection-test outcome the portal renders as the test report; it is
  // data, not an HTTP transport error (SG-29/BDB-12 reviewed).
  success: boolean;
  message?: string;
  error?: string;
  details?: Record<string, unknown>;
};

@Injectable()
export class IntegrationsTestService {
  private readonly logger = new Logger(IntegrationsTestService.name);

  constructor(
    private httpService: HttpService,
    private credentials: IntegrationsCredentialsService,
    private messagingTest: IntegrationsMessagingTestService,
  ) {}

  async testConnection(
    tenantId: string,
    type: string,
    provider: string,
    credentialsArg?: Record<string, unknown>,
  ): Promise<TestResult> {
    const creds: Record<string, unknown> | null =
      credentialsArg ||
      (await this.credentials.getCredentials(tenantId, type, provider));
    if (!creds)
      throw new BadRequestException('No credentials provided or found');

    if (type === 'mpesa') return this.testMpesa(creds);
    if (type === 'airtel') return this.testAirtel(creds);
    if (type === 'sms') return this.messagingTest.testSms(provider, creds);
    if (type === 'email') return this.messagingTest.testEmail(creds);
    if (type === 'whatsapp') return this.messagingTest.testWhatsapp(creds);
    if (type === 'stripe') return this.testStripe(creds);

    throw new BadRequestException(`Unknown integration type: ${type}`);
  }

  private async testMpesa(creds: Record<string, unknown>): Promise<TestResult> {
    const { consumerKey, consumerSecret, isSandbox } = creds as {
      consumerKey: string;
      consumerSecret: string;
      isSandbox?: boolean;
    };
    const baseUrl = isSandbox
      ? 'https://sandbox.safaricom.co.ke'
      : 'https://api.safaricom.co.ke';
    const url = `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`;
    try {
      const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString(
        'base64',
      );
      const response = await firstValueFrom(
        this.httpService.get<{ access_token?: string }>(url, {
          headers: { Authorization: `Basic ${auth}` },
        }),
      );
      if (response.data?.access_token) {
        return {
          success: true,
          message: 'Connection successful',
          details: { access_token: '***' },
        };
      }
    } catch (err: unknown) {
      const e = err as {
        response?: { data?: { errorMessage?: string } };
        message?: string;
      };
      const errorMsg =
        e.response?.data?.errorMessage || e.message || 'Unknown error';
      this.logger.error(`MPesa connection check failed: ${errorMsg}`);
      return { success: false, error: `Connection failed: ${errorMsg}` };
    }
    return {
      success: false,
      error: 'Connection failed: No access token received',
    };
  }

  private async testAirtel(
    creds: Record<string, unknown>,
  ): Promise<TestResult> {
    const clientId = (creds.api_key ?? creds.client_id) as string | undefined;
    const clientSecret = (creds.api_secret ?? creds.client_secret) as
      | string
      | undefined;
    if (!clientId || !clientSecret)
      return { success: false, error: 'Missing Airtel Money API credentials' };
    const baseUrl =
      creds.environment === 'production'
        ? 'https://openapi.airtel.africa'
        : 'https://openapiuat.airtel.africa';
    try {
      const response = await firstValueFrom(
        this.httpService.post<{ access_token?: string }>(
          `${baseUrl}/auth/oauth2/token`,
          {
            client_id: clientId,
            client_secret: clientSecret,
            grant_type: 'client_credentials',
          },
          { headers: { 'Content-Type': 'application/json' } },
        ),
      );
      if (response.data?.access_token) {
        return {
          success: true,
          message: 'Airtel Money connection successful',
          details: { access_token: '***' },
        };
      }
    } catch (err: unknown) {
      const e = err as {
        response?: { data?: { error_description?: string; message?: string } };
        message?: string;
      };
      const errorMsg =
        e.response?.data?.error_description ||
        e.response?.data?.message ||
        e.message ||
        'Unknown error';
      this.logger.error(`Airtel Money connection check failed: ${errorMsg}`);
      return { success: false, error: `Connection failed: ${errorMsg}` };
    }
    return {
      success: false,
      error: 'Connection failed: No access token received',
    };
  }

  private async testStripe(
    creds: Record<string, unknown>,
  ): Promise<TestResult> {
    const secret_key = creds.secret_key as string;
    if (!secret_key) return { success: false, error: 'Missing secret key' };
    try {
      const response = await firstValueFrom(
        this.httpService.get('https://api.stripe.com/v1/balance', {
          headers: { Authorization: `Bearer ${secret_key}` },
        }),
      );
      if (response.data) {
        return {
          success: true,
          message: 'Stripe Connection Successful',
          details: { account_id: '***' },
        };
      }
    } catch (err: unknown) {
      const e = err as {
        response?: { data?: { error?: { message?: string } } };
        message?: string;
      };
      const errorMsg =
        e.response?.data?.error?.message || e.message || 'Unknown error';
      this.logger.error(`Stripe connection check failed: ${errorMsg}`);
      return { success: false, error: `Connection failed: ${errorMsg}` };
    }
    return { success: false, error: 'Connection failed' };
  }
}
