import {
  BadRequestException,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ClientClaimsService } from './client-claims.service';
import {
  REGISTER_DEVICE_FIELDS,
  deviceRef,
  resolveClaimScope,
  splitDeviceClaims,
  type DeviceClaim,
} from './security-devices-claims.helper';

/**
 * SecurityDevicesService — trusted-device registration and lookup. The
 * trusted_devices table carries no tenant_id; the controller's
 * SameTenantUserGuard proves :userId is a tenant-mate of the caller before
 * these methods run, so records cannot be created/read across tenants.
 *
 * Feature 80 FR-019: a client's device-integrity, root/jailbreak, presence,
 * distribution or signature assertion never decides trust. Claims are split
 * off before any write or lookup, recorded as telemetry only (best effort,
 * under the server-derived tenant and school), and their recording outcome
 * never changes the response.
 */
@Injectable()
export class SecurityDevicesService {
  private readonly logger = new Logger(SecurityDevicesService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly claims?: ClientClaimsService,
  ) {}

  /** Register (or refresh) a trusted device for the user. */
  async register(userId: string, body: unknown, tenantId?: string | null) {
    const { fields: dto, claims } = splitDeviceClaims(
      body,
      REGISTER_DEVICE_FIELDS,
    );
    const fingerprint = dto.device_fingerprint ?? '';
    if (!fingerprint)
      throw new BadRequestException('device_fingerprint is required');
    const now = new Date();
    // Upsert on the (user_id, device_fingerprint) unique key: re-trusting an
    // existing device refreshes its metadata + last_used_at rather than
    // throwing a unique-constraint error. Only REGISTER_DEVICE_FIELDS reach it.
    const row = await this.prisma.trusted_devices.upsert({
      where: {
        user_id_device_fingerprint: {
          user_id: userId,
          device_fingerprint: fingerprint,
        },
      },
      create: {
        user_id: userId,
        device_fingerprint: fingerprint,
        device_name: dto.device_name ?? null,
        device_type: dto.device_type ?? null,
        browser: dto.browser ?? null,
        os: dto.os ?? null,
        ip_address: dto.ip_address ?? null,
        last_used_at: now,
      },
      update: {
        device_name: dto.device_name ?? undefined,
        device_type: dto.device_type ?? undefined,
        browser: dto.browser ?? undefined,
        os: dto.os ?? undefined,
        ip_address: dto.ip_address ?? undefined,
        last_used_at: now,
        updated_at: now,
      },
    });
    await this.recordTelemetry(userId, tenantId, fingerprint, claims);
    return row;
  }

  /**
   * Whether the user has a trusted device with the given fingerprint. The
   * answer comes from trusted_devices only; claims in `body` are telemetry.
   */
  async check(
    userId: string,
    fingerprint: string,
    tenantId?: string | null,
    body?: unknown,
  ): Promise<{ isTrusted: boolean }> {
    const { claims } = splitDeviceClaims(body, [] as const);
    const device = await this.prisma.trusted_devices.findFirst({
      where: { user_id: userId, device_fingerprint: fingerprint },
      select: { id: true },
    });
    await this.recordTelemetry(userId, tenantId, fingerprint, claims);
    return { isTrusted: !!device };
  }

  /**
   * Record claims as telemetry. Never throws and returns nothing: a claim
   * cannot grant authority, telemetry permission or availability, and a
   * telemetry outage cannot change a device outcome.
   */
  private async recordTelemetry(
    userId: string,
    tenantId: string | null | undefined,
    fingerprint: string,
    claims: readonly DeviceClaim[],
  ): Promise<void> {
    if (claims.length === 0 || !this.claims || !fingerprint) return;
    try {
      const scope = await resolveClaimScope(this.prisma, tenantId, userId);
      if (!scope) return;
      const device_ref = deviceRef(fingerprint);
      for (const claim of claims)
        await this.claims.record(scope, { device_ref, ...claim });
    } catch {
      // Class only: no identifier, fingerprint or claim value in the log.
      this.logger.warn('client claim telemetry not recorded');
    }
  }
}
