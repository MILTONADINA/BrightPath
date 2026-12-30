import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateIpWhitelistDto } from './dto/misc-security.dto';
import {
  anyRangeRuleMatches,
  canonicalIpText,
  IP_WHITELIST_ENFORCEMENT,
  parseIpRule,
} from './misc-ip-whitelist-match.helper';

/**
 * Allowlisted IPs for the tenant (ip_whitelist). The model has no soft-delete
 * column, so removal flips is_active=false. Tenant resolved from caller.
 *
 * Matching lives in misc-ip-whitelist-match.helper.ts: the column accepts
 * "IP address or CIDR" per CreateIpWhitelistDto, and SQL string equality — what
 * check() used to do — can never match a CIDR rule, so every range an operator
 * saved was silently dead. Entries are canonicalised on write and evaluated
 * numerically on read.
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
    // Fail closed on an un-evaluable rule. A stored entry that no address can
    // ever match ("192.168.1", "10.0.0.0/99", a hostname) is worse than no
    // entry: the operator is told the allowlist saved and believes the address
    // is covered. Canonical text also keeps the (tenant, ip) natural key real —
    // 2001:DB8::1 and 2001:db8:0:0:0:0:0:1 are one entry, not two.
    const rule = parseIpRule(dto.ip_address);
    if (!rule) {
      throw new BadRequestException(
        'ip_address must be a valid IPv4/IPv6 address or CIDR range',
      );
    }
    const ipAddress = rule.text;
    // Idempotency: (tenant_id, ip_address) is the natural key — a re-submit of
    // the same IP must not stack duplicate allowlist rows. On a hit, re-activate
    // and refresh the entry in place (description/expires_at) rather than create.
    const existing = await this.prisma.ip_whitelist.findFirst({
      where: { tenant_id: tenantId, ip_address: ipAddress },
      select: { id: true },
    });
    if (existing) {
      return this.prisma.ip_whitelist.update({
        where: { id: existing.id, tenant_id: tenantId },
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
        ip_address: ipAddress,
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
      where: { id, tenant_id: tenantId },
      data: { is_active: false, updated_at: new Date() },
    });
    return { success: true };
  }

  async check(
    userId: string,
    ip: string,
  ): Promise<{ isWhitelisted: boolean; enforced_on_requests: boolean }> {
    const tenantId = await this.resolveTenant(userId);
    const now = new Date();
    const active = {
      tenant_id: tenantId,
      is_active: true,
      OR: [{ expires_at: null }, { expires_at: { gt: now } }],
    };
    // The answer is advisory: nothing gates a request on this list yet, so the
    // caller is told so explicitly instead of inferring enforcement from a
    // true/false. See IP_WHITELIST_ENFORCEMENT / security-enforcement.ts.
    const enforced = IP_WHITELIST_ENFORCEMENT.enforced_on_requests;

    // Single-host rules resolve in SQL. Query the canonical form alongside the
    // literal so entries written before canonicalisation still match.
    const canonical = canonicalIpText(ip);
    const literals = canonical && canonical !== ip ? [canonical, ip] : [ip];
    const exact = await this.prisma.ip_whitelist.findFirst({
      where: { ...active, ip_address: { in: literals } },
      select: { id: true },
    });
    if (exact) return { isWhitelisted: true, enforced_on_requests: enforced };

    // CIDR rules cannot be resolved by SQL equality — scan them numerically.
    const matched = await anyRangeRuleMatches(ip, (cursorId, take) =>
      this.prisma.ip_whitelist.findMany({
        where: { ...active, ip_address: { contains: '/' } },
        select: { id: true, ip_address: true },
        orderBy: { id: 'asc' },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    );
    return { isWhitelisted: matched, enforced_on_requests: enforced };
  }
}
