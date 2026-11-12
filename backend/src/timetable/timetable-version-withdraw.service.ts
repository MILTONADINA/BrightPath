import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { TimetableVersionWithdrawDto } from './dto/timetable-version.dto';
import {
  mapTimetableDbError,
  timetableDbToken,
} from './timetable-version-errors.helper';
import {
  TIMETABLE_VERSIONS_FEATURE,
  TIMETABLE_VERSIONS_MIGRATION,
} from './timetable-version-policy.helper';
import { timetableVersionSchool } from './timetable-version-scope.helper';
import { recordTimetableSignal } from './timetable-version-signals.helper';

export interface TimetableWithdrawalView {
  fact_id: string;
  version_id: string;
  kind: 'withdraw';
  effective_at: string;
  notice_message: string | null;
  reason: string;
  applied: boolean;
  draft_retained: boolean;
}

/**
 * Withdrawal (FR-016, FR-017, US-89.7): records one immutable fact at an explicit
 * effective time (not earlier than the policy notice), keeps the draft that produced
 * the version and cannot publish anything: the database function has no path that
 * creates or promotes a version.
 */
@Injectable()
export class TimetableVersionWithdrawService {
  constructor(private readonly prisma: PrismaService) {}

  withdraw(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    versionId: string,
    dto: TimetableVersionWithdrawDto,
  ): Promise<TimetableWithdrawalView> {
    return requireAppliedSchema(
      TIMETABLE_VERSIONS_FEATURE,
      TIMETABLE_VERSIONS_MIGRATION,
      async () => {
        const org = await timetableVersionSchool(
          this.prisma,
          actorId,
          tenantId,
          scope,
        );
        const effective = new Date(dto.effective_at);
        let factId: string;
        try {
          const rows = await this.prisma.$queryRaw<
            { id: string }[]
          >`SELECT public.timetable_version_withdraw(${tenantId}::uuid, ${org}::uuid, ${versionId}::uuid, ${actorId}::uuid, ${dto.intent_id}::uuid, ${effective}::timestamptz, ${dto.notice_message ?? null}, ${dto.reason}, ${dto.base_version}::int) AS id`;
          factId = rows[0].id;
        } catch (error) {
          recordTimetableSignal('timetable_withdraw_total', {
            outcome: timetableDbToken(error) ? 'refused' : 'error',
          });
          return mapTimetableDbError(error);
        }
        recordTimetableSignal('timetable_withdraw_total', { outcome: 'ok' });
        const fact = await this.prisma.timetable_withdrawals.findFirst({
          where: { id: factId, tenant_id: tenantId, organization_id: org },
        });
        const version = await this.prisma.timetable_versions.findFirst({
          where: { id: versionId, tenant_id: tenantId, organization_id: org },
          select: { state: true, source_draft_id: true },
        });
        if (!fact || !version) {
          throw new DomainException(
            ErrorCode.TIMETABLE_VERSION_NOT_FOUND,
            'Timetable version not found',
          );
        }
        const draft = version.source_draft_id
          ? await this.prisma.timetable_versions.findFirst({
              where: {
                id: version.source_draft_id,
                tenant_id: tenantId,
                organization_id: org,
                state: { in: ['draft', 'validated'] },
              },
              select: { id: true },
            })
          : null;
        return {
          fact_id: fact.id,
          version_id: fact.version_id,
          kind: 'withdraw',
          effective_at: fact.effective_at.toISOString(),
          notice_message: fact.notice_message,
          reason: fact.reason,
          applied: version.state === 'withdrawn',
          draft_retained: draft !== null,
        };
      },
    );
  }
}
