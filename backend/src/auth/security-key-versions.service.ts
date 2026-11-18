import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  operatorPrincipal,
  pageLimit,
  requireCapability,
  toKeyVersionDto,
} from './security-keys-supply-chain.helper';
import type { AuthenticatedRequest } from './authenticated-request.interface';
import type {
  SecurityKeysKeyVersionPageDto,
  SecurityKeysListQueryDto,
} from './dto/security-keys-supply-chain.dto';

/**
 * Feature 80 GET /security/keys: key versions by purpose with state and
 * fingerprint prefix. encryption_key_versions is PLATFORM_CONTROL_PLANE (no
 * tenant column, closed catalogue class); access is the deny-by-default
 * operator capability, never a role label. No key material exists to return.
 */
@Injectable()
export class SecurityKeyVersionsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    req: AuthenticatedRequest,
    query: SecurityKeysListQueryDto,
    now = new Date(),
  ): Promise<SecurityKeysKeyVersionPageDto> {
    requireCapability(operatorPrincipal(req), 'security.keys.read');
    const take = pageLimit(query.limit);
    const rows = await this.prisma.encryption_key_versions.findMany({
      where: {
        ...(query.purpose ? { purpose: query.purpose } : {}),
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: take + 1,
      select: {
        id: true,
        purpose: true,
        key_id: true,
        state: true,
        fingerprint_prefix: true,
        created_at: true,
        rotated_at: true,
        retire_after: true,
      },
    });
    const page = rows.slice(0, take);
    return {
      items: page.map((r) => toKeyVersionDto(r, now)),
      next_cursor: rows.length > take ? page[page.length - 1].id : null,
    };
  }
}
