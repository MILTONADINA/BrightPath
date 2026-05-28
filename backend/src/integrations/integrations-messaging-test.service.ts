import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import * as nodemailer from 'nodemailer';
import { firstValueFrom } from 'rxjs';

type TestResult = {
  success: boolean;
  message?: string;
  error?: string;
  details?: Record<string, unknown>;
};

@Injectable()
export class IntegrationsMessagingTestService {
  private readonly logger = new Logger(IntegrationsMessagingTestService.name);

  constructor(private httpService: HttpService) {}

  async testSms(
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

  async testEmail(creds: Record<string, unknown>): Promise<TestResult> {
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

  async testWhatsapp(creds: Record<string, unknown>): Promise<TestResult> {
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
