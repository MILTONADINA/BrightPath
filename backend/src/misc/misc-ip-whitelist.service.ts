import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateIpWhitelistDto } from './dto/misc-security.dto';

/**
 * Allowlisted IPs for the tenant (ip_whitelist). The model has no soft-delete
 * column, so removal flips is_active=false. Tenant resolved from caller.
 */
@Injectable()
export class MiscIpWhitelistService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }
    return profile.tenant_id;
  }

  async list(userId: string) {
    const tenantId = await this.resolveTenant(userId);
    return this.prisma.ip_whitelist.findMany({
      where: { tenant_id: tenantId, is_active: true },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async create(userId: string, dto: CreateIpWhitelistDto) {
    const tenantId = await this.resolveTenant(userId);
    // Idempotency: (tenant_id, ip_address) is the natural key — a re-submit of
    // the same IP must not stack duplicate allowlist rows. On a hit, re-activate
    // and refresh the entry in place (description/expires_at) rather than create.
    const existing = await this.prisma.ip_whitelist.findFirst({
      where: { tenant_id: tenantId, ip_address: dto.ip_address },
      select: { id: true },
    });
    if (existing) {
      return this.prisma.ip_whitelist.update({
        where: { id: existing.id },
        data: {
          description: dto.description ?? null,
          is_active: dto.is_active ?? true,
          expires_at: dto.expires_at ? new Date(dto.expires_at) : null,
          updated_at: new Date(),
        },
      });
    }
    return this.prisma.ip_whitelist.create({
      data: {
        tenant_id: tenantId,
        ip_address: dto.ip_address,
        description: dto.description ?? null,
        is_active: dto.is_active ?? true,
        expires_at: dto.expires_at ? new Date(dto.expires_at) : null,
      },
    });
  }

  async remove(userId: string, id: string) {
    const tenantId = await this.resolveTenant(userId);
    const existing = await this.prisma.ip_whitelist.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('IP whitelist entry not found');
    }
    await this.prisma.ip_whitelist.update({
      where: { id },
      data: { is_active: false, updated_at: new Date() },
    });
    return { success: true };
  }

  async check(userId: string, ip: string): Promise<{ isWhitelisted: boolean }> {
    const tenantId = await this.resolveTenant(userId);
    const now = new Date();
    const match = await this.prisma.ip_whitelist.findFirst({
      where: {
        tenant_id: tenantId,
        ip_address: ip,
        is_active: true,
        OR: [{ expires_at: null }, { expires_at: { gt: now } }],
      },
      select: { id: true },
    });
    return { isWhitelisted: !!match };
  }
}
