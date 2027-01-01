import { ForbiddenException, Injectable } from '@nestjs/common';
import {
  grantSchools,
  type SchoolCapabilityGrant,
} from '../auth/role-grants/school-capability-grants.helper';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ATTENDANCE_CAPTURE_NOT_GRANTED } from './attendance-capture-grant.helper';
import {
  DECIDE_CAPABILITY,
  assertGrantNow,
  assertNotOwnMark,
  type CorrectionActor,
} from './attendance-correction-authority.helper';
import {
  CORRECTION_REQUESTS_FEATURE,
  CORRECTION_REQUESTS_MIGRATION,
  auditRequest,
  decidedReplay,
  toRequestView,
  type RequestRow,
} from './attendance-correction-request.helper';
import { correctableMark } from './attendance-register-correctable.helper';
import { insertRegisterCorrection } from './attendance-register-correction-write.helper';
import type {
  CorrectionRequestViewDto,
  DecideCorrectionRequestDto,
} from './dto/attendance-correction-request.dto';
import type { CorrectRegisterMarkDto } from './dto/attendance-register-correction.dto';

/** Rule 19: a second person approves or rejects one waiting correction. */
@Injectable()
export class AttendanceCorrectionDecisionService {
  constructor(private readonly prisma: PrismaService) {}

  decide(
    actor: CorrectionActor,
    grants: readonly SchoolCapabilityGrant[],
    requestId: string,
    dto: DecideCorrectionRequestDto,
  ): Promise<CorrectionRequestViewDto> {
    return requireAppliedSchema(
      CORRECTION_REQUESTS_FEATURE,
      CORRECTION_REQUESTS_MIGRATION,
      async () => {
        const plan = await beforeWrite(() =>
          this.review(actor, grants, requestId, dto),
        );
        if (plan.replay) return plan.replay;
        return this.write(actor, plan.row, plan.reviewed, dto);
      },
    );
  }

  private async review(
    actor: CorrectionActor,
    grants: readonly SchoolCapabilityGrant[],
    requestId: string,
    dto: DecideCorrectionRequestDto,
  ) {
    const row = await this.prisma.attendance_correction_requests.findFirst({
      where: {
        id: requestId,
        tenant_id: actor.tenantId,
        organization_id: { in: grantSchools(grants) },
      },
    });
    // One answer for a request that is missing, foreign or another school's.
    if (!row) throw new ForbiddenException(ATTENDANCE_CAPTURE_NOT_GRANTED);
    if (row.requested_by === actor.actorId) {
      throw new ForbiddenException(
        'The person who asked for a correction cannot decide it',
      );
    }
    await assertNotOwnMark(this.prisma, actor, row.student_id);
    if (row.state !== 'pending') {
      const replay = decidedReplay(row, actor.actorId, dto);
      await this.prisma.$transaction(async (tx) => {
        await lockSchoolGrants(tx, actor.tenantId, row.organization_id);
        await assertGrantNow(
          tx,
          actor,
          row.organization_id,
          DECIDE_CAPABILITY,
          true,
        );
      });
      return { replay, row, reviewed: null };
    }
    if (dto.base_version_no !== row.base_version_no) {
      throw new DomainException(
        ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
        'This is not the version the request was made against; reload and review',
        { current_version_no: row.base_version_no },
      );
    }
    // A rejection writes no mark, so it needs no open register.
    const reviewed =
      dto.decision === 'approve'
        ? await correctableMark(this.prisma, scopeOf(row), row)
        : null;
    return { replay: null, row, reviewed };
  }

  private async write(
    actor: CorrectionActor,
    row: RequestRow,
    reviewed: Awaited<ReturnType<typeof correctableMark>> | null,
    dto: DecideCorrectionRequestDto,
  ): Promise<CorrectionRequestViewDto> {
    const state = dto.decision === 'approve' ? 'approved' : 'rejected';
    const decision = {
      state,
      decided_by: actor.actorId,
      decided_at: new Date(),
      decision_intent_id: dto.intent_id,
      decision_reason: dto.reason.trim(),
    };
    await this.prisma.$transaction(async (tx) => {
      await beforeWrite(async () => {
        await lockSchoolGrants(tx, actor.tenantId, row.organization_id);
        await assertGrantNow(
          tx,
          actor,
          row.organization_id,
          DECIDE_CAPABILITY,
          true,
        );
      });
      const taken = await tx.attendance_correction_requests.updateMany({
        where: {
          id: row.id,
          tenant_id: actor.tenantId,
          organization_id: row.organization_id,
          state: 'pending',
        },
        data: decision,
      });
      if (taken.count !== 1) {
        throw new DomainException(
          ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
          'This request was decided while you reviewed it; reload',
        );
      }
      if (reviewed) {
        // The version is the requester's; the register's own version guards it.
        await insertRegisterCorrection(
          this.prisma,
          tx,
          row.requested_by,
          scopeOf(row),
          reviewed.register,
          reviewed.mark,
          {
            intent_id: row.intent_id,
            student_id: row.student_id,
            status: row.status as CorrectRegisterMarkDto['status'],
            base_version_no: row.base_version_no,
            base_status:
              row.base_status as CorrectRegisterMarkDto['base_status'],
            reason: row.reason,
          },
        );
      }
      await auditRequest(
        this.prisma,
        tx,
        actor.actorId,
        row,
        `attendance.register.correction.${dto.decision}` as const,
        dto.intent_id,
        'UPDATE',
      );
    });
    return toRequestView({ ...row, ...decision });
  }
}

function scopeOf(row: RequestRow) {
  return {
    tenantId: row.tenant_id,
    organizationId: row.organization_id,
    recordId: row.attendance_record_id,
  };
}
