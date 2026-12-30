import { Inject, Injectable, Optional } from '@nestjs/common';
import { rolesHolding } from '../auth/role-grants/first-school-role.catalogue';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { RoundOptionsQueryDto } from './dto/security-round-options.dto';
import {
  principalInSchool,
  type SecurityActor,
} from './security-operations.helper';
import {
  SECURITY_ROUND_APPROVERS,
  requireRoundReader,
  type SecurityRoundApprovers,
} from './security-round-assignment-lifecycle.helper';

const RECORD = 'security.round.record';
const DEFAULT_LIMIT = 25;

export interface Option {
  id: string;
  label: string;
}

/**
 * J130 (feature 33 FR-019): what a named round approver picks from. Officers
 * are the members of the school who hold the round-recording grant; rounds are
 * the rounds this school has already assigned (there is no round register).
 * PROVISIONAL: both populations are narrower than what an assignment accepts.
 */
@Injectable()
export class SecurityRoundOptionsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(SECURITY_ROUND_APPROVERS)
    private readonly approvers?: SecurityRoundApprovers,
  ) {}

  async list(actor: SecurityActor, query: RoundOptionsQueryDto) {
    await requireRoundReader(this.approvers, this.prisma, actor);
    const limit = query.limit ?? DEFAULT_LIMIT;
    const ids =
      query.kind === 'officer'
        ? await this.officerIds(actor, limit + 1, query.cursor)
        : await this.roundIds(actor, limit + 1, query.cursor);
    const page = ids.slice(0, limit);
    const data =
      query.kind === 'officer'
        ? await this.officers(actor, page)
        : await this.rounds(actor, page);
    const hasMore = ids.length > limit;
    return {
      data,
      has_more: hasMore,
      next_cursor: hasMore ? page[page.length - 1] : null,
      pagination: 'LIVE_KEYSET' as const,
    };
  }

  /** People with any recording grant row; each is decided afterwards. */
  private async officerIds(actor: SecurityActor, take: number, after?: string) {
    const rows = await this.prisma.access_grants.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.schoolId,
        scope_kind: 'SCHOOL',
        status: 'ACTIVE',
        OR: [
          { role: { in: rolesHolding(RECORD) } },
          { role: null, operations: { has: RECORD } },
        ],
        ...(after ? { principal_id: { gt: after } } : {}),
      },
      select: { principal_id: true },
      distinct: ['principal_id'],
      orderBy: { principal_id: 'asc' },
      take,
    });
    return rows.flatMap((row) => row.principal_id ?? []);
  }

  /** A page can be shorter than asked: ended or withdrawn grants drop out. */
  private async officers(actor: SecurityActor, ids: string[]) {
    const eligible: string[] = [];
    for (const id of ids) {
      if (id === actor.userId) continue;
      if (
        (await this.holdsRecording(actor, id)) &&
        (await principalInSchool(this.prisma, actor, id))
      )
        eligible.push(id);
    }
    const profiles = await this.prisma.profiles.findMany({
      where: {
        id: { in: eligible },
        tenant_id: actor.tenantId,
        organization_id: actor.schoolId,
      },
      select: { id: true, full_name: true },
      take: 100,
    });
    const names = new Map(profiles.map((p) => [p.id, p.full_name]));
    return eligible.map((id): Option => ({
      id,
      label: names.get(id)?.trim() || `Name not recorded (${id.slice(0, 8)})`,
    }));
  }

  private async holdsRecording(actor: SecurityActor, personId: string) {
    try {
      return await holdsCapability(
        actor.tenantId,
        actor.schoolId,
        RECORD,
        personId,
        new Date(),
        this.prisma,
      );
    } catch (error) {
      // Held, but only with a second factor: the officer proves it in use.
      if (
        error instanceof DomainException &&
        error.code === ErrorCode.SECURITY_STEP_UP_REQUIRED
      )
        return true;
      throw error;
    }
  }

  private async roundIds(actor: SecurityActor, take: number, after?: string) {
    const rows = await this.prisma.security_round_assignments.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.schoolId,
        ...(after ? { round_id: { gt: after } } : {}),
      },
      select: { round_id: true },
      distinct: ['round_id'],
      orderBy: { round_id: 'asc' },
      take,
    });
    return rows.map((row) => row.round_id);
  }

  /** Each round is named by its newest assignment. */
  private async rounds(actor: SecurityActor, ids: string[]) {
    const options: Option[] = [];
    for (const id of ids) {
      const latest = await this.prisma.security_round_assignments.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: actor.schoolId,
          round_id: id,
        },
        select: { required_checkpoints: true, window_start: true },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      });
      if (latest)
        options.push({
          id,
          label: `${latest.required_checkpoints.join(', ')} (from ${latest.window_start.toISOString()})`,
        });
    }
    return options;
  }
}
