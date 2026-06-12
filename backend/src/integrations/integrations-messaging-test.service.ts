import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import * as nodemailer from 'nodemailer';
import { firstValueFrom } from 'rxjs';
import { promises as dns } from 'node:dns';
import { isIP } from 'node:net';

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
      if (this.isBlockedAddress(host)) {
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
      if (this.isBlockedAddress(address)) {
        throw new Error(`host ${host} resolves to blocked address ${address}`);
      }
    }
    return addresses[0]?.address ?? host; // Pin connection to a vetted address.
  }

  /** Returns true for loopback / private / link-local / metadata addresses. */
  private isBlockedAddress(address: string): boolean {
    const version = isIP(address);
    if (version === 4) return this.isBlockedIpv4(address);
    if (version === 6) return this.isBlockedIpv6(address);
    return true; // unparseable — fail closed
  }

  private isBlockedIpv4(address: string): boolean {
    const parts = address.split('.').map((p) => Number(p));
    if (parts.length !== 4 || parts.some((p) => Number.isNaN(p))) return true;
    const [a, b] = parts;
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 10) return true; // 10.0.0.0/8 private
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 private
    if (a === 192 && b === 168) return true; // 192.168.0.0/16 private
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local + metadata
    if (a === 0) return true; // 0.0.0.0/8 "this host"
    return false;
  }

  private isBlockedIpv6(address: string): boolean {
    const normalized = address.toLowerCase().split('%')[0];
    if (normalized === '::1' || normalized === '::') return true; // loopback / unspecified
    // IPv4-mapped (::ffff:a.b.c.d) — validate the embedded IPv4.
    const mapped = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return this.isBlockedIpv4(mapped[1]);
    if (normalized.startsWith('fe80')) return true; // fe80::/10 link-local
    // fc00::/7 unique-local (fc.. and fd..)
    const firstByte = parseInt(normalized.split(':')[0].padStart(4, '0'), 16);
    if ((firstByte & 0xfe00) === 0xfc00) return true;
    return false;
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
