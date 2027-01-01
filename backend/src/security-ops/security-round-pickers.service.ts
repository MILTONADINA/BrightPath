/**
 * The lists the issue screen picks from, for the school's named round approver
 * only (feature 33 FR-019): the school's rounds and its guards. A round with no
 * school recorded is listed as such when its officer holds the grant at this
 * school, and can never be issued on.
 */
import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  afterSecurityCursor,
  decodeSecurityCursor,
  securityPage,
  securityPageLimit,
  type SecurityActor,
} from './security-operations.helper';
import type { SecurityOpsCursorQueryDto } from './dto/security-operations.dto';
import {
  requireRoundReader,
  SECURITY_ROUND_APPROVERS,
  type SecurityRoundApprovers,
} from './security-round-assignment-lifecycle.helper';
import { ROUND_RECORD } from './security-round-school.helper';

/** A list cut short can only hide a guard, never add one. */
const GUARD_CAP = 100;

@Injectable()
export class SecurityRoundPickersService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(SECURITY_ROUND_APPROVERS)
    private readonly approvers?: SecurityRoundApprovers,
  ) {}

  /** People of the school holding a live round grant there. */
  private async guardIds(actor: SecurityActor): Promise<string[]> {
    const now = new Date();
    const grants = await this.prisma.access_grants.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.schoolId,
        scope_kind: 'SCHOOL',
        status: 'ACTIVE',
        role: null,
        delegable: false,
        operations: { has: ROUND_RECORD },
        effective_from: { lte: now },
        OR: [{ effective_to: null }, { effective_to: { gt: now } }],
      },
      select: { id: true, principal_id: true },
      orderBy: { principal_id: 'asc' },
      take: GUARD_CAP,
    });
    // A withdrawal is its own row: a withdrawn grant offers nobody.
    const revoked = await this.prisma.access_grant_revocations.findMany({
      where: {
        tenant_id: actor.tenantId,
        grant_id: { in: grants.map((g) => g.id) },
      },
      select: { grant_id: true },
      take: GUARD_CAP,
    });
    const gone = new Set(revoked.map((r) => r.grant_id));
    const live = grants.filter((g) => !gone.has(g.id));
    return [...new Set(live.flatMap((g) => g.principal_id ?? []))];
  }

  async officers(actor: SecurityActor) {
    await requireRoundReader(this.approvers, this.prisma, actor);
    const rows = await this.prisma.profiles.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.schoolId,
        id: { in: await this.guardIds(actor) },
        NOT: { id: actor.userId },
      },
      select: { id: true, full_name: true },
      orderBy: [{ full_name: 'asc' }, { id: 'asc' }],
      take: GUARD_CAP,
    });
    return {
      data: rows.map((row) => ({
        id: row.id,
        name: row.full_name ?? 'Name not recorded',
      })),
    };
  }

  async rounds(actor: SecurityActor, query: SecurityOpsCursorQueryDto) {
    await requireRoundReader(this.approvers, this.prisma, actor);
    const limit = securityPageLimit(query.limit);
    const rows = await this.prisma.security_rounds.findMany({
      where: {
        tenant_id: actor.tenantId,
        AND: [
          {
            OR: [
              { organization_id: actor.schoolId },
              {
                organization_id: null,
                officer_id: { in: await this.guardIds(actor) },
              },
            ],
          },
          afterSecurityCursor(decodeSecurityCursor(query.cursor)),
        ],
      },
      select: {
        id: true,
        checkpoint: true,
        round_time: true,
        created_at: true,
        organization_id: true,
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const page = securityPage(rows, limit);
    return {
      ...page,
      data: page.data.map((row) => ({
        id: row.id,
        checkpoint: row.checkpoint,
        round_time: row.round_time,
        school_recorded: row.organization_id !== null,
      })),
      pagination: 'LIVE_KEYSET' as const,
    };
  }
}
