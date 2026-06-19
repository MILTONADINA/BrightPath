import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import * as nodemailer from 'nodemailer';
import { firstValueFrom } from 'rxjs';
import { promises as dns } from 'node:dns';
import { isIP } from 'node:net';
import { isBlockedAddress } from '../common/ssrf-guard';

type TestResult = {
  success: boolean; // envelope: intentional 200 — success:false here is a connection-test outcome (report data, not an HTTP error; SG-29/BDB-12)
  message?: string;
  error?: string;
  details?: Record<string, unknown>;
};

const SMTP_CONNECTION_TIMEOUT_MS = 5000;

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
    let safeAddress: string;
    try {
      safeAddress = await this.resolveSafeSmtpAddress(smtpHost);
    } catch (err: unknown) {
      this.logger.warn(
        `SMTP host rejected (SSRF guard): ${(err as Error).message}`,
      );
      return { success: false, error: 'Connection failed: invalid SMTP host' };
    }
    try {
      // Connect to the VALIDATED address so nodemailer cannot re-resolve DNS at
      // connect time (closes the rebinding TOCTOU bypass); name/servername keep
      // the original host for SNI + certificate validation.
      const transporter = nodemailer.createTransport({
        host: safeAddress,
        port: Number(smtpPort),
        secure: Number(smtpPort) === 465,
        name: smtpHost,
        tls: { servername: smtpHost },
        auth: { user: smtpUsername, pass: smtpPassword },
        connectionTimeout: SMTP_CONNECTION_TIMEOUT_MS,
        greetingTimeout: SMTP_CONNECTION_TIMEOUT_MS,
      });
      await transporter.verify();
      return { success: true, message: 'SMTP Connection Verified' };
    } catch (err: unknown) {
      this.logger.error(`SMTP connection failed: ${(err as Error).message}`);
      return {
        success: false,
        error: 'Connection failed: unable to reach SMTP server',
      };
    }
  }

  /** SSRF guard: resolves the host once and returns a vetted IP literal to connect to (blocking loopback/RFC1918/link-local/metadata). Throws when all resolved addresses are unsafe. */
  private async resolveSafeSmtpAddress(host: string): Promise<string> {
    if (isIP(host)) {
      if (isBlockedAddress(host)) {
        throw new Error(`blocked IP literal: ${host}`);
      }
      return host;
    }
    let addresses: { address: string }[];
    try {
      addresses = await dns.lookup(host, { all: true });
    } catch {
      return host; // Unresolvable — transport surfaces a generic failure.
    }
    for (const { address } of addresses) {
      if (isBlockedAddress(address)) {
        throw new Error(`host ${host} resolves to blocked address ${address}`);
      }
    }
    return addresses[0]?.address ?? host; // Pin connection to a vetted address.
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
