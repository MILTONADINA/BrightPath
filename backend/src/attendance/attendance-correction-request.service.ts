import { ForbiddenException, Injectable } from '@nestjs/common';
import {
  grantsAt,
  type SchoolCapabilityGrant,
} from '../auth/role-grants/school-capability-grants.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ATTENDANCE_CAPTURE_NOT_GRANTED } from './attendance-capture-grant.helper';
import {
  assertCorrectorNow,
  assertNotOwnMark,
  type CorrectionActor,
} from './attendance-correction-authority.helper';
import { correctionNeedsSecondPerson } from './attendance-correction.helper';
import {
  CORRECTION_REQUESTS_FEATURE,
  CORRECTION_REQUESTS_MIGRATION,
  auditRequest,
  requestByIntent,
  toRequestView,
} from './attendance-correction-request.helper';
import { isUniqueViolation } from './attendance-intent.helper';
import { resolveMutableAttendanceRecordLeaf } from './attendance-record-authz.helper';
import { correctableMark } from './attendance-register-correctable.helper';
import type { CorrectRegisterMarkDto } from './dto/attendance-register-correction.dto';
import type { CorrectionRequestViewDto } from './dto/attendance-correction-request.dto';

/**
 * Rule 18: where the published policy asks for a second person, the corrector
 * stores a waiting request. The effective mark does not move.
 */
@Injectable()
export class AttendanceCorrectionRequestService {
  constructor(private readonly prisma: PrismaService) {}

  propose(
    actor: CorrectionActor,
    grants: readonly SchoolCapabilityGrant[],
    recordId: string,
    dto: CorrectRegisterMarkDto,
  ): Promise<CorrectionRequestViewDto> {
    const { actorId, tenantId } = actor;
    return requireAppliedSchema(
      CORRECTION_REQUESTS_FEATURE,
      CORRECTION_REQUESTS_MIGRATION,
      async () => {
        const plan = await beforeWrite(async () => {
          const organizationId = await resolveMutableAttendanceRecordLeaf(
            this.prisma,
            recordId,
            tenantId,
            actorId,
          );
          if (grantsAt(grants, organizationId).length === 0) {
            throw new ForbiddenException(ATTENDANCE_CAPTURE_NOT_GRANTED);
          }
          await assertNotOwnMark(this.prisma, actor, dto.student_id);
          const replay = await this.stored(
            actorId,
            tenantId,
            organizationId,
            recordId,
            dto,
          );
          if (replay) {
            await this.prisma.$transaction((tx) =>
              assertCorrectorNow(tx, actor, organizationId, recordId),
            );
            return { replay, organizationId };
          }
          await correctableMark(
            this.prisma,
            { tenantId, organizationId, recordId },
            dto,
          );
          if (
            !(await correctionNeedsSecondPerson(
              this.prisma,
              tenantId,
              organizationId,
            ))
          ) {
            throw new DomainException(
              ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
              'The school asks for no second person; correct the mark directly',
              { second_person_required: false },
            );
          }
          return { replay: null, organizationId };
        });
        if (plan.replay) return plan.replay;
        return this.store(actor, plan.organizationId, recordId, dto);
      },
    );
  }

  private stored(
    actorId: string,
    tenantId: string,
    organizationId: string,
    recordId: string,
    dto: CorrectRegisterMarkDto,
  ) {
    return requestByIntent(
      this.prisma,
      actorId,
      tenantId,
      organizationId,
      recordId,
      dto,
    );
  }

  private async store(
    actor: CorrectionActor,
    organizationId: string,
    recordId: string,
    dto: CorrectRegisterMarkDto,
  ): Promise<CorrectionRequestViewDto> {
    const { actorId, tenantId } = actor;
    try {
      const row = await this.prisma.$transaction(async (tx) => {
        await assertCorrectorNow(tx, actor, organizationId, recordId);
        const created = await tx.attendance_correction_requests.create({
          data: {
            tenant_id: tenantId,
            organization_id: organizationId,
            attendance_record_id: recordId,
            student_id: dto.student_id,
            intent_id: dto.intent_id,
            base_version_no: dto.base_version_no,
            base_status: dto.base_status,
            status: dto.status,
            reason: dto.reason.trim(),
            requested_by: actorId,
          },
        });
        await auditRequest(
          this.prisma,
          tx,
          actorId,
          created,
          'attendance.register.correction.propose',
          dto.intent_id,
          'CREATE',
        );
        return created;
      });
      return toRequestView(row);
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const winner = await this.stored(
        actorId,
        tenantId,
        organizationId,
        recordId,
        dto,
      );
      if (winner) return winner;
      throw new DomainException(
        ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
        'A correction of this mark already waits for a decision',
        { pending_request: true },
      );
    }
  }
}
