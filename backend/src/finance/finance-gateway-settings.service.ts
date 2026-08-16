import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import axios from 'axios';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import {
  decryptGatewaySettings,
  gatewayErrorMessage,
  mergeGatewaySecrets,
  safeGatewayView,
} from './finance-gateway-settings.util';
import { findOrMigrateMpesaGatewayRow } from './mpesa-canonical-settings.helper';

type Result = { success: boolean; message?: string };

/**
 * Payment-gateway credential storage (M-Pesa/Stripe) + connection tests.
 * Secrets are encrypted at rest via EncryptionService (ENCRYPTION_KEY); the raw
 * config is never persisted in plaintext. Tests make a live call to the gateway
 * and fail gracefully when credentials are absent or invalid.
 */
@Injectable()
export class FinanceGatewaySettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly enc: EncryptionService,
  ) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /**
   * Absent config → {}. Undecryptable config → THROWS (see
   * decryptGatewaySettings): a key fault must never be reported as "no config",
   * or the next save overwrites live credentials with the UI's blanks.
   */
  private decryptSettings(settings: unknown): Record<string, unknown> {
    return decryptGatewaySettings(settings, (c) => this.enc.decrypt(c));
  }

  /**
   * SAFE, client-facing view. Secrets (consumer_secret, passkey, secret_key,
   * webhook_secret, …) are write-only and NEVER returned — only enablement
   * state, a configured flag, and non-secret identifiers. See safeGatewayView.
   */
  async get(
    userId: string,
    gateway: string,
  ): Promise<Record<string, unknown> | null> {
    const t = await this.tenant(userId);
    if (!t) return null;
    const row =
      gateway === 'mpesa'
        ? await findOrMigrateMpesaGatewayRow(this.prisma, this.enc, t)
        : await this.prisma.payment_gateway_settings.findFirst({
            where: { tenant_id: t, gateway },
          });
    if (!row) return null;
    return safeGatewayView(gateway, this.decryptSettings(row.settings), row);
  }

  /**
   * SERVER-ONLY: fully-decrypted config (real secret_key/consumer_secret/passkey/
   * collection_url/api_key/…) for charge initiation and connection tests. NEVER
   * expose this over a controller — only the redacted get() is client-facing.
   * Always tenant-scoped (derived from the caller's profile), so an initiator can
   * never read another tenant's gateway credentials.
   */
  async getForCharge(
    userId: string,
    gateway: string,
  ): Promise<Record<string, unknown> | null> {
    const t = await this.tenant(userId);
    if (!t) return null;
    return this.getForTenant(t, gateway);
  }

  /** Server-only decrypted config for a cleanup job's persisted tenant id. */
  async getForTenant(
    tenantId: string,
    gateway: string,
  ): Promise<Record<string, unknown> | null> {
    const row =
      gateway === 'mpesa'
        ? await findOrMigrateMpesaGatewayRow(this.prisma, this.enc, tenantId)
        : await this.prisma.payment_gateway_settings.findFirst({
            where: { tenant_id: tenantId, gateway },
          });
    if (!row) return null;
    return {
      ...this.decryptSettings(row.settings),
      is_enabled: row.is_active ?? false,
      ...(gateway === 'mpesa' ? { is_sandbox: row.test_mode ?? true } : {}),
    };
  }

  /**
   * Encrypt + upsert the gateway credentials. Omitted/blank secret fields
   * PRESERVE the stored value (mergeGatewaySecrets), so toggling is_enabled
   * never wipes credentials the admin didn't re-enter.
   */
  async upsert(
    userId: string,
    gateway: string,
    dto: Record<string, unknown> & {
      is_enabled?: boolean;
      is_sandbox?: boolean;
    },
  ): Promise<Result> {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    const { is_enabled, is_sandbox, ...incoming } = dto;
    const existing =
      gateway === 'mpesa'
        ? await findOrMigrateMpesaGatewayRow(this.prisma, this.enc, t)
        : await this.prisma.payment_gateway_settings.findFirst({
            where: { tenant_id: t, gateway },
            select: { id: true, settings: true },
          });
    const merged = mergeGatewaySecrets(
      this.decryptSettings(existing?.settings),
      incoming,
    );
    const data = {
      settings: { _enc: this.enc.encrypt(JSON.stringify(merged)) },
      is_active: !!is_enabled,
      test_mode: gateway === 'mpesa' ? !!is_sandbox : true,
      updated_at: new Date(),
    };
    if (existing) {
      await this.prisma.payment_gateway_settings.update({
        where: { id: existing.id },
        data,
      });
    } else {
      await this.prisma.payment_gateway_settings.create({
        data: { tenant_id: t, gateway, ...data },
      });
    }
    return { success: true };
  }

  /** Live connection test against the gateway using stored credentials. */
  async test(userId: string, gateway: string): Promise<Result> {
    const cfg = await this.getForCharge(userId, gateway);
    // envelope: intentional 200 — connection-test outcome is report data the
    // portal renders (pass/fail + message), not an HTTP error.
    if (!cfg) return { success: false, message: 'Gateway not configured' };
    try {
      if (gateway === 'mpesa') {
        const auth = Buffer.from(
          `${cfg.consumer_key as string}:${cfg.consumer_secret as string}`,
        ).toString('base64');
        const base = cfg.is_sandbox
          ? 'https://sandbox.safaricom.co.ke'
          : 'https://api.safaricom.co.ke';
        await axios.get(
          `${base}/oauth/v1/generate?grant_type=client_credentials`,
          { headers: { Authorization: `Basic ${auth}` }, timeout: 10000 },
        );
      } else {
        await axios.get('https://api.stripe.com/v1/balance', {
          headers: { Authorization: `Bearer ${cfg.secret_key as string}` },
          timeout: 10000,
        });
      }
      return { success: true, message: 'Connection successful' };
    } catch (e) {
      // envelope: intentional 200 — a failed credential test is the expected
      // negative outcome of this endpoint, reported as data.
      return { success: false, message: gatewayErrorMessage(e) };
    }
  }

  async configureGateway(
    userId: string,
    gatewayId: string,
    config: Record<string, unknown>,
  ): Promise<Result> {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    const { count } = await this.prisma.payment_gateways.updateMany({
      where: { id: gatewayId, tenant_id: t },
      data: {
        config_encrypted: this.enc.encrypt(JSON.stringify(config)),
        updated_at: new Date(),
      },
    });
    if (count === 0) throw new NotFoundException('Gateway not found');
    return { success: true };
  }
}
