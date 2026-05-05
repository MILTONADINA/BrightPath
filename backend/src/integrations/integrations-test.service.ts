import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import * as nodemailer from 'nodemailer';
import { firstValueFrom } from 'rxjs';
import { IntegrationsCredentialsService } from './integrations-credentials.service';

type TestResult = {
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
    if (type === 'sms') return this.testSms(provider, creds);
    if (type === 'email') return this.testEmail(creds);
    if (type === 'whatsapp') return this.testWhatsapp(creds);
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

  private async testSms(
    provider: string,
    creds: Record<string, unknown>,
  ): Promise<TestResult> {
    if (provider === 'africas_talking' || provider === 'africastalking') {
      const { apiKey, username, isSandbox } = creds as {
        apiKey: string;
        username: string;
        isSandbox?: boolean;
      };
      if (!apiKey || !username)
        return { success: false, error: 'Missing apiKey or username' };
      const baseUrl = isSandbox
        ? 'https://api.sandbox.africastalking.com'
        : 'https://api.africastalking.com';
      const url = `${baseUrl}/version1/user?username=${username}`;
      try {
        const response = await firstValueFrom(
          this.httpService.get(url, {
            headers: { apiKey, Accept: 'application/json' },
          }),
        );
        const atResponse = response.data as {
          UserData?: { balance?: string };
        } | null;
        if (atResponse?.UserData) {
          return {
            success: true,
            message: "SMS Connection Verified (Africa's Talking)",
            details: { balance: atResponse.UserData.balance },
          };
        }
      } catch (err: unknown) {
        const e = err as { message: string; response?: { data?: unknown } };
        this.logger.error(
          `AT SMS connection failed: ${e.message}`,
          e.response?.data,
        );
        return { success: false, error: `Connection failed: ${e.message}` };
      }
      return { success: false, error: 'Invalid response from provider' };
    }
    return {
      success: true,
      message: `SMS Connection Check Skipped for ${provider} (Not Implemented)`,
    };
  }

  private async testEmail(creds: Record<string, unknown>): Promise<TestResult> {
    const { smtpHost, smtpPort, smtpUsername, smtpPassword } = creds as {
      smtpHost: string;
      smtpPort: string | number;
      smtpUsername: string;
      smtpPassword?: string;
    };
    if (!smtpHost || !smtpPort || !smtpUsername) {
      return { success: false, error: 'Missing SMTP configuration fields' };
    }
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: Number(smtpPort),
        secure: Number(smtpPort) === 465,
        auth: { user: smtpUsername, pass: smtpPassword },
      });
      await transporter.verify();
      return { success: true, message: 'SMTP Connection Verified' };
    } catch (err: unknown) {
      const e = err as Error;
      this.logger.error(`SMTP connection failed: ${e.message}`);
      return { success: false, error: `Connection failed: ${e.message}` };
    }
  }

  private async testWhatsapp(
    creds: Record<string, unknown>,
  ): Promise<TestResult> {
    const { accessToken, phoneNumberId } = creds as {
      accessToken: string;
      phoneNumberId: string;
    };
    if (!accessToken || !phoneNumberId) {
      return { success: false, error: 'Missing accessToken or phoneNumberId' };
    }
    try {
      const url = `https://graph.facebook.com/v17.0/${phoneNumberId}`;
      const response = await firstValueFrom(
        this.httpService.get(url, {
          headers: { Authorization: `Bearer ${accessToken}` },
        }),
      );
      const waResponse = response.data as { id?: string } | null;
      if (waResponse?.id === phoneNumberId) {
        return { success: true, message: 'WhatsApp Connection Verified' };
      }
    } catch (err: unknown) {
      const e = err as { message: string; response?: { data?: unknown } };
      this.logger.error(
        `WhatsApp connection failed: ${e.message}`,
        e.response?.data,
      );
      return { success: false, error: `Connection failed: ${e.message}` };
    }
    return { success: false, error: 'Validation failed' };
  }
}
