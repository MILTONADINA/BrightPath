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
import { assertCanApproveAttendanceRecord } from './attendance-approval-authz.helper';
import { ATTENDANCE_CAPTURE_NOT_GRANTED } from './attendance-capture-grant.helper';
import {
  assertCorrectorNow,
  assertNotOwnMark,
} from './attendance-correction-authority.helper';
import { correctionNeedsSecondPerson } from './attendance-correction.helper';
import { correctableMark } from './attendance-register-correctable.helper';
import { ATTENDANCE_RECORD_STATUS } from './attendance-record-status';
import { resolveMutableAttendanceRecordLeaf } from './attendance-record-authz.helper';
import {
  appendRegisterCorrection,
  registerCorrectionByIntent,
} from './attendance-register-correction-write.helper';
import {
  REGISTER_CORRECTIONS_FEATURE,
  REGISTER_CORRECTIONS_MIGRATION,
} from './attendance-register-correction.helper';
import { reopenApprovedRegister } from './attendance-register-reopen.helper';
import type {
  CorrectRegisterMarkDto,
  RegisterCorrectionViewDto,
  RegisterReopeningViewDto,
  ReopenRegisterDto,
} from './dto/attendance-register-correction.dto';

/**
 * Corrections of a mark on a submitted or completed register, and the approver's
 * reopening of an approved one (BP-ATTENDANCE-CORRECT-001, FR-010; feature 31,
 * "Correcting a mark on a submitted register").
 */
@Injectable()
export class AttendanceRegisterCorrectionService {
  constructor(private readonly prisma: PrismaService) {}

  correct(
    actorId: string,
    tenantId: string,
    grants: readonly SchoolCapabilityGrant[],
    recordId: string,
    dto: CorrectRegisterMarkDto,
    sessionId: string | null = null,
  ): Promise<RegisterCorrectionViewDto> {
    const actor = { actorId, tenantId, sessionId };
    return requireAppliedSchema(
      REGISTER_CORRECTIONS_FEATURE,
      REGISTER_CORRECTIONS_MIGRATION,
      async () => {
        const plan = await beforeWrite(async () => {
          // Permission to mark this class, decided now: one refusal for a
          // register that is missing, foreign or another teacher's.
          const organizationId = await resolveMutableAttendanceRecordLeaf(
            this.prisma,
            recordId,
            tenantId,
            actorId,
          );
          if (grantsAt(grants, organizationId).length === 0) {
            throw new ForbiddenException(ATTENDANCE_CAPTURE_NOT_GRANTED);
          }
          const scope = { tenantId, organizationId, recordId };
          await assertNotOwnMark(this.prisma, actor, dto.student_id);
          // Before any state check: a lost response replays its own version.
          const replay = await registerCorrectionByIntent(
            this.prisma,
            actorId,
            scope,
            dto,
          );
          if (replay) {
            await this.prisma.$transaction((tx) =>
              assertCorrectorNow(tx, actor, organizationId, recordId),
            );
            return { replay };
          }
          const found = await correctableMark(this.prisma, scope, dto);
          if (
            await correctionNeedsSecondPerson(
              this.prisma,
              tenantId,
              organizationId,
            )
          ) {
            throw new DomainException(
              ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
              'The school asks for a second person; send this correction for approval',
              { second_person_required: true },
            );
          }
          return { replay: null, scope, ...found };
        });
        if (plan.replay) return plan.replay;
        return appendRegisterCorrection(
          this.prisma,
          actorId,
          plan.scope,
          plan.register,
          plan.mark,
          dto,
          (tx) =>
            assertCorrectorNow(tx, actor, plan.scope.organizationId, recordId),
        );
      },
    );
  }

  reopen(
    actorId: string,
    tenantId: string,
    grants: readonly SchoolCapabilityGrant[],
    roles: string[] | undefined,
    recordId: string,
    dto: ReopenRegisterDto,
  ): Promise<RegisterReopeningViewDto> {
    return requireAppliedSchema(
      REGISTER_CORRECTIONS_FEATURE,
      REGISTER_CORRECTIONS_MIGRATION,
      async () => {
        const organizationId = await this.grantedRegisterSchool(
          tenantId,
          grants,
          recordId,
        );
        // Who may approve this register may reopen it (INV-AUTHZ-037).
        await assertCanApproveAttendanceRecord(
          this.prisma,
          recordId,
          { tenant_id: tenantId, organization_id: organizationId },
          actorId,
          ATTENDANCE_RECORD_STATUS.APPROVED,
          roles,
        );
        return reopenApprovedRegister(
          this.prisma,
          actorId,
          { tenantId, organizationId, recordId },
          dto,
        );
      },
    );
  }

  /**
   * The register's school, when the caller's grant covers it and its class is
   * that school's. No capture grant: an approver need not teach the class. One
   * refusal for a missing, foreign or other school's register.
   */
  private async grantedRegisterSchool(
    tenantId: string,
    grants: readonly SchoolCapabilityGrant[],
    recordId: string,
  ): Promise<string> {
    const register = await this.prisma.attendance_records.findFirst({
      where: { id: recordId, tenant_id: tenantId },
      select: { organization_id: true, class_id: true },
    });
    const organizationId = register?.organization_id;
    if (organizationId && grantsAt(grants, organizationId).length > 0) {
      const ownClass = await this.prisma.classes.findFirst({
        where: {
          id: register.class_id ?? '',
          tenant_id: tenantId,
          organization_id: organizationId,
        },
        select: { id: true },
      });
      if (ownClass) return organizationId;
    }
    throw new ForbiddenException(ATTENDANCE_CAPTURE_NOT_GRANTED);
  }
}
