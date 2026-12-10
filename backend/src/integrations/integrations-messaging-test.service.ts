import { Injectable, Logger, Optional } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import * as nodemailer from 'nodemailer';
import { providerHttp } from '../common/provider-http-deadline.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderDecisionsService } from './provider-decisions.service';
import {
  parseAllowedSmtpPort,
  resolveSafeSmtpAddress,
} from './integrations-smtp-port.helper';
import { admitSmsConnectionTest } from './integrations-provider-gate.helper';

type TestResult = {
  provider_status?: string; // FR-021: never ENABLED
  success: boolean; // envelope: intentional 200 — success:false here is a connection-test outcome (report data, not an HTTP error; SG-29/BDB-12)
  message?: string;
  error?: string;
  details?: Record<string, unknown>;
};

const SMTP_CONNECTION_TIMEOUT_MS = 5000;
const MESSAGING_TEST_TIMEOUT_MS = 10000;

@Injectable()
export class IntegrationsMessagingTestService {
  private readonly logger = new Logger(IntegrationsMessagingTestService.name);

  constructor(
    private httpService: HttpService,
    @Optional() private readonly prisma?: PrismaService,
    @Optional() private readonly decisions?: ProviderDecisionsService,
  ) {}

  /**
   * Feature 73 FR-017: an SMS probe runs only on the official path and only
   * when the exact SMS decision admits it (expired pricing or an unadmitted
   * purpose refuses with PROVIDER.OPERATION.NOT_ADMITTED). testEmail has its
   * own contract and never passes through this gate.
   */
  async testSms(
    provider: string,
    creds: Record<string, unknown>,
    tenantId?: string,
  ): Promise<TestResult> {
    const { apiKey, username } = creds as {
      apiKey?: string;
      username?: string;
    };
    const official =
      provider === 'africas_talking' || provider === 'africastalking';
    if (official && (!apiKey || !username))
      return { success: false, error: 'Missing apiKey or username' };
    const admission = await admitSmsConnectionTest(
      { prisma: this.prisma, decisions: this.decisions },
      tenantId,
      provider,
      creds,
    );
    const result = await this.probeAfricasTalking(
      apiKey as string,
      username as string,
      admission.environment === 'sandbox',
    );
    return result.success
      ? { ...result, provider_status: admission.provider_status }
      : result;
  }

  /** Reached only after admitSmsConnectionTest (sandbox iff username 'sandbox'). */
  private async probeAfricasTalking(
    apiKey: string,
    username: string,
    sandbox: boolean,
  ): Promise<TestResult> {
    const baseUrl = sandbox
      ? 'https://api.sandbox.africastalking.com'
      : 'https://api.africastalking.com';
    const url = `${baseUrl}/version1/user?username=${username}`;
    try {
      const response = await providerHttp.get(this.httpService, url, {
        headers: { apiKey, Accept: 'application/json' },
        timeout: MESSAGING_TEST_TIMEOUT_MS,
      });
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
    } catch {
      this.logger.error('AT SMS connection failed');
      return {
        success: false,
        error: 'Connection failed: unable to reach SMS provider',
      };
    }
    return { success: false, error: 'Invalid response from provider' };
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
    // Refused before DNS or any socket: only the standard submission ports.
    const port = parseAllowedSmtpPort(smtpPort);
    if (port === null) {
      this.logger.warn('SMTP port rejected: not an allowed submission port');
      return {
        success: false,
        error: 'Connection failed: SMTP port not allowed',
      };
    }
    let safeAddress: string;
    try {
      safeAddress = await resolveSafeSmtpAddress(smtpHost);
    } catch {
      this.logger.warn('SMTP host rejected by SSRF guard');
      return { success: false, error: 'Connection failed: invalid SMTP host' };
    }
    try {
      // Connect to the VALIDATED address so nodemailer cannot re-resolve DNS at
      // connect time (closes the rebinding TOCTOU bypass); name/servername keep
      // the original host for SNI + certificate validation.
      const transporter = nodemailer.createTransport({
        host: safeAddress,
        port,
        secure: port === 465,
        name: smtpHost,
        tls: { servername: smtpHost },
        auth: { user: smtpUsername, pass: smtpPassword },
        connectionTimeout: SMTP_CONNECTION_TIMEOUT_MS,
        greetingTimeout: SMTP_CONNECTION_TIMEOUT_MS,
      });
      await transporter.verify();
      return { success: true, message: 'SMTP Connection Verified' };
    } catch {
      this.logger.error('SMTP connection failed');
      return {
        success: false,
        error: 'Connection failed: unable to reach SMTP server',
      };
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
      const url = `https://graph.facebook.com/v17.0/${encodeURIComponent(phoneNumberId)}`;
      const response = await providerHttp.get(this.httpService, url, {
        headers: { Authorization: `Bearer ${accessToken}` },
        timeout: MESSAGING_TEST_TIMEOUT_MS,
      });
      const waResponse = response.data as { id?: string } | null;
      if (waResponse?.id === phoneNumberId) {
        return { success: true, message: 'WhatsApp Connection Verified' };
      }
    } catch {
      this.logger.error('WhatsApp connection failed');
      return {
        success: false,
        error: 'Connection failed: unable to reach WhatsApp provider',
      };
    }
    return { success: false, error: 'Validation failed' };
  }
}
