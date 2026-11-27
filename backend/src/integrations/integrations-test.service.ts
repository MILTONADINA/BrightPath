import {
  Injectable,
  BadRequestException,
  Logger,
  Optional,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { IntegrationsCredentialsService } from './integrations-credentials.service';
import { IntegrationsMessagingTestService } from './integrations-messaging-test.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderDecisionsService } from './provider-decisions.service';
import {
  admitPaymentConnectionTest,
  mpesaEnvironment,
  refuseIntegration,
} from './integrations-provider-gate.helper';

type TestResult = {
  /** FR-021: never ENABLED; a test PASS is not release authority. */
  provider_status?: string;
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
    @Optional() private readonly prisma?: PrismaService,
    @Optional() private readonly decisions?: ProviderDecisionsService,
  ) {}

  /**
   * Feature 73 FR-016 / FR-021: every provider probe is admitted first by the
   * exact provider decision (deny => PROVIDER.OPERATION.NOT_ADMITTED for THAT
   * provider only). A PASS reports at most SANDBOX / LIVE_PENDING_RELEASE and
   * never production ENABLED. Email keeps its own contract (FR-017).
   */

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

    if (type === 'email') return this.messagingTest.testEmail(creds);
    if (type === 'sms') {
      return this.messagingTest.testSms(provider, creds, tenantId);
    }
    // OPEN QUESTION (FR-015/FR-017): no WhatsApp catalogue operation or
    // product version is defined, so the probe stays unreachable.
    if (type === 'whatsapp') refuseIntegration('operation_undefined');
    const probe =
      type === 'mpesa'
        ? () => this.testMpesa(creds)
        : type === 'airtel'
          ? () => this.testAirtel(creds)
          : type === 'stripe'
            ? () => this.testStripe(creds)
            : null;
    if (!probe) {
      throw new BadRequestException(`Unknown integration type: ${type}`);
    }
    const admission = await admitPaymentConnectionTest(
      { prisma: this.prisma, decisions: this.decisions },
      tenantId,
      type,
      provider,
      creds,
    );
    const result = await probe();
    return result.success
      ? { ...result, provider_status: admission.provider_status }
      : result;
  }

  private async testMpesa(creds: Record<string, unknown>): Promise<TestResult> {
    const consumerKey = (creds.consumerKey ?? creds.consumer_key) as string;
    const consumerSecret = (creds.consumerSecret ??
      creds.consumer_secret) as string;
    // Same environment the provider decision was evaluated for (FR-016).
    const baseUrl =
      mpesaEnvironment(creds) === 'sandbox'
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
    } catch {
      this.logger.error('MPesa connection check failed');
      return { success: false, error: 'Connection test failed' };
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
      string | undefined;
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
    } catch {
      this.logger.error('Airtel Money connection check failed');
      return { success: false, error: 'Connection test failed' };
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
    } catch {
      this.logger.error('Stripe connection check failed');
      return { success: false, error: 'Connection test failed' };
    }
    return { success: false, error: 'Connection failed' };
  }
}
