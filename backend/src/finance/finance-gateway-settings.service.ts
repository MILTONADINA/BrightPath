import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import {
  decryptGatewaySettings,
  gatewayErrorMessage,
  isGatewayDispatchReady,
  safeGatewayView,
} from './finance-gateway-settings.util';
import {
  findOrMigrateCanonicalGateway,
  patchCanonicalGateway,
  resolveGatewayProvider,
} from './canonical-gateway-settings.helper';
import { resolveFinanceTenant } from './finance-tenant-context.helper';
import { gatewayOperationAdmissionStatus as admissionStatus } from './gateway-operation-admission-status.helper';
import { financeForbidden } from './finance-refusal';

type Result = { success: boolean; message?: string };

@Injectable()
export class FinanceGatewaySettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly enc: EncryptionService,
  ) {}

  /** Undecryptable config throws; it must never look like an empty config. */
  private decryptSettings(settings: unknown): Record<string, unknown> {
    return decryptGatewaySettings(settings, (c) => this.enc.decrypt(c));
  }

  /** Client-safe view plus per-operation admission status; secrets remain write-only. */
  async get(
    userId: string,
    gateway: string,
    trustedTenantId?: string,
  ): Promise<Record<string, unknown> | null> {
    const t = await resolveFinanceTenant(this.prisma, userId, trustedTenantId);
    if (!t) return null;
    const row = await findOrMigrateCanonicalGateway(
      this.prisma,
      this.enc,
      t,
      gateway,
    );
    if (!row) return null;
    const config = this.withRuntimeSettings(
      gateway,
      this.decryptSettings(row.settings),
      row.test_mode,
    );
    return {
      ...safeGatewayView(gateway, config, {
        ...row,
        is_active:
          (row.is_active ?? false) && isGatewayDispatchReady(gateway, config),
      }),
      operation_admission: await admissionStatus(this.prisma, t, gateway),
    };
  }

  /** Server-only decrypted config for charge initiation. */
  async getForCharge(
    userId: string,
    gateway: string,
    trustedTenantId?: string,
  ): Promise<Record<string, unknown> | null> {
    const t = await resolveFinanceTenant(this.prisma, userId, trustedTenantId);
    if (!t) return null;
    return this.getForTenant(t, gateway);
  }

  /** Server-only decrypted config for a cleanup job's persisted tenant id. */
  async getForTenant(
    tenantId: string,
    gateway: string,
  ): Promise<Record<string, unknown> | null> {
    const row = await findOrMigrateCanonicalGateway(
      this.prisma,
      this.enc,
      tenantId,
      gateway,
    );
    if (!row) return null;
    const config = this.withRuntimeSettings(
      gateway,
      this.decryptSettings(row.settings),
      row.test_mode,
    );
    return {
      ...config,
      is_enabled:
        (row.is_active ?? false) && isGatewayDispatchReady(gateway, config),
      ...(gateway === 'mpesa' ? { is_sandbox: row.test_mode ?? true } : {}),
      merchant_environment: row.test_mode === false ? 'production' : 'sandbox',
      ...(gateway === 'stripe' ? { is_test_mode: row.test_mode ?? true } : {}),
    };
  }

  private withRuntimeSettings(
    gateway: string,
    config: Record<string, unknown>,
    testMode: boolean | null,
  ): Record<string, unknown> {
    if (gateway === 'mpesa') {
      return { ...config, callback_url: process.env.MPESA_CALLBACK_URL };
    }
    return gateway === 'stripe'
      ? { ...config, is_test_mode: testMode ?? true }
      : config;
  }

  /** Encrypt and CAS-save; omitted secrets preserve their stored value. */
  async upsert(
    userId: string,
    gateway: string,
    dto: Record<string, unknown> & {
      is_enabled?: boolean;
      is_sandbox?: boolean;
    },
    trustedTenantId?: string,
  ): Promise<Result> {
    const t = await resolveFinanceTenant(this.prisma, userId, trustedTenantId);
    if (!t) throw financeForbidden('No tenant context');
    await this.upsertForTenant(t, gateway, dto);
    return { success: true };
  }

  async upsertForTenant(
    tenantId: string,
    gateway: string,
    dto: Record<string, unknown> & {
      is_enabled?: boolean;
      is_sandbox?: boolean;
    },
  ): Promise<void> {
    await patchCanonicalGateway({
      prisma: this.prisma,
      encryption: this.enc,
      tenantId,
      gateway,
      patch: dto,
    });
  }

  /** Live connection test against the gateway using stored credentials. */
  async test(
    userId: string,
    gateway: string,
    trustedTenantId?: string,
  ): Promise<Result> {
    const cfg = await this.getForCharge(userId, gateway, trustedTenantId);
    // envelope: intentional 200 — connection-test outcome is report data the
    // portal renders (pass/fail + message), not an HTTP error.
    if (!cfg || !isGatewayDispatchReady(gateway, cfg)) {
      return { success: false, message: 'Gateway configuration is incomplete' };
    }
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
    trustedTenantId?: string,
  ): Promise<Result> {
    const t = await resolveFinanceTenant(this.prisma, userId, trustedTenantId);
    if (!t) throw financeForbidden('No tenant context');
    const provider = await resolveGatewayProvider(this.prisma, t, gatewayId);
    await this.upsertForTenant(t, provider, config);
    return { success: true };
  }
}
