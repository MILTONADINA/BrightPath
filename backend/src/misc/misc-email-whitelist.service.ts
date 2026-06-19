import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEmailWhitelistDto } from './dto/misc-admin.dto';

/**
 * Pre-approved institutional emails (email_whitelist). The Prisma model stores
 * email_pattern + description + is_active (no soft-delete column), so the
 * portal's user_type/first_name/last_name/expires_at are serialised into the
 * description JSON and "delete" flips is_active=false.
 */
@Injectable()
export class MiscEmailWhitelistService {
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

  private serialiseMeta(dto: CreateEmailWhitelistDto): string {
    return JSON.stringify({
      user_type: dto.user_type ?? null,
      first_name: dto.first_name ?? null,
      last_name: dto.last_name ?? null,
      expires_at: dto.expires_at ?? null,
    });
  }

  private present(row: {
    id: string;
    tenant_id: string;
    email_pattern: string;
    description: string | null;
    is_active: boolean | null;
    created_at: Date | null;
  }) {
    let meta: Record<string, unknown> = {};
    try {
      meta = row.description
        ? (JSON.parse(row.description) as Record<string, unknown>)
        : {};
    } catch {
      meta = {};
    }
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      email: row.email_pattern,
      user_type: (meta.user_type as string) ?? '',
      first_name: (meta.first_name as string) ?? '',
      last_name: (meta.last_name as string) ?? '',
      used: false,
      used_at: null,
      expires_at: (meta.expires_at as string) ?? null,
      is_active: row.is_active ?? true,
      created_at: row.created_at?.toISOString() ?? new Date().toISOString(),
    };
  }

  async list(userId: string) {
    const tenantId = await this.resolveTenant(userId);
    const rows = await this.prisma.email_whitelist.findMany({
      where: { tenant_id: tenantId, is_active: true },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
    return rows.map((r) => this.present(r));
  }

  async create(userId: string, dto: CreateEmailWhitelistDto) {
    const tenantId = await this.resolveTenant(userId);
    // Idempotency: (tenant_id, email_pattern) is the natural key — a re-submit
    // of the same email must not stack duplicate allowlist rows. On a hit,
    // re-activate and refresh the serialised metadata in place rather than
    // create.
    const existing = await this.prisma.email_whitelist.findFirst({
      where: { tenant_id: tenantId, email_pattern: dto.email },
      select: { id: true },
    });
    if (existing) {
      const updated = await this.prisma.email_whitelist.update({
        where: { id: existing.id },
        data: {
          description: this.serialiseMeta(dto),
          is_active: true,
          updated_at: new Date(),
        },
      });
      return this.present(updated);
    }
    const row = await this.prisma.email_whitelist.create({
      data: {
        tenant_id: tenantId,
        email_pattern: dto.email,
        description: this.serialiseMeta(dto),
        is_active: true,
      },
    });
    return this.present(row);
  }

  async remove(userId: string, id: string) {
    const tenantId = await this.resolveTenant(userId);
    const existing = await this.prisma.email_whitelist.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Whitelisted email not found');
    }
    await this.prisma.email_whitelist.update({
      where: { id },
      data: {
        is_active: false,
        updated_at: new Date(),
      } satisfies Prisma.email_whitelistUpdateInput,
    });
    return { success: true };
  }
}
