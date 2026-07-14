import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AddTrustedDeviceDto } from './dto/security-extras.dto';

/**
 * SecurityDevicesService — trusted-device registration and lookup. The
 * trusted_devices table carries no tenant_id; the controller's
 * SameTenantUserGuard proves :userId is a tenant-mate of the caller before
 * these methods run, so records cannot be created/read across tenants.
 */
@Injectable()
export class SecurityDevicesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Register (or refresh) a trusted device for the user. */
  async register(userId: string, dto: AddTrustedDeviceDto) {
    const now = new Date();
    // Upsert on the (user_id, device_fingerprint) unique key: re-trusting an
    // existing device refreshes its metadata + last_used_at rather than
    // throwing a unique-constraint error.
    return this.prisma.trusted_devices.upsert({
      where: {
        user_id_device_fingerprint: {
          user_id: userId,
          device_fingerprint: dto.device_fingerprint,
        },
      },
      create: {
        user_id: userId,
        device_fingerprint: dto.device_fingerprint,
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
  }

  /** Whether the user has a trusted device with the given fingerprint. */
  async check(
    userId: string,
    fingerprint: string,
  ): Promise<{ isTrusted: boolean }> {
    const device = await this.prisma.trusted_devices.findFirst({
      where: { user_id: userId, device_fingerprint: fingerprint },
      select: { id: true },
    });
    return { isTrusted: !!device };
  }
}
