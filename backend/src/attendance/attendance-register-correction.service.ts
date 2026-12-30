import { ForbiddenException, Injectable } from '@nestjs/common';
import {
  grantsAt,
  type SchoolCapabilityGrant,
} from '../auth/role-grants/school-capability-grants.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import { assertCanApproveAttendanceRecord } from './attendance-approval-authz.helper';
import { ATTENDANCE_CAPTURE_NOT_GRANTED } from './attendance-capture-grant.helper';
import { DAY_MS, correctionWindowDays } from './attendance-correction.helper';
import { ATTENDANCE_RECORD_STATUS } from './attendance-record-status';
import { resolveMutableAttendanceRecordLeaf } from './attendance-record-authz.helper';
import {
  appendRegisterCorrection,
  currentRegisterMark,
  registerCorrectionByIntent,
} from './attendance-register-correction-write.helper';
import {
  CORRECTABLE_REGISTER_STATUSES,
  REGISTER_CORRECTIONS_FEATURE,
  REGISTER_CORRECTIONS_MIGRATION,
  registerNotCorrectable,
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
  ): Promise<RegisterCorrectionViewDto> {
    return requireAppliedSchema(
      REGISTER_CORRECTIONS_FEATURE,
      REGISTER_CORRECTIONS_MIGRATION,
      async () => {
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
        // Before any state check: a lost response replays its own version.
        const replay = await registerCorrectionByIntent(
          this.prisma,
          scope,
          dto,
        );
        if (replay) return replay;

        const register = await this.prisma.attendance_records.findFirst({
          where: {
            id: recordId,
            tenant_id: tenantId,
            organization_id: organizationId,
          },
          select: { status: true, marked_at: true, updated_at: true },
        });
        if (
          !register ||
          !CORRECTABLE_REGISTER_STATUSES.includes(register.status)
        ) {
          throw registerNotCorrectable(register?.status ?? 'unknown');
        }
        const days = await correctionWindowDays(
          this.prisma,
          tenantId,
          organizationId,
        );
        if (Date.now() > register.marked_at.getTime() + days * DAY_MS) {
          throw new DomainException(
            ErrorCode.ATTENDANCE_CORRECTION_WINDOW_CLOSED,
            'The correction window for this register has closed',
          );
        }
        const mark = await currentRegisterMark(
          this.prisma,
          scope,
          dto.student_id,
        );
        // An in-place edit changes the mark and leaves version_no, so both
        // the version and the mark the caller saw must still be current.
        if (
          dto.base_version_no !== mark.versionNo ||
          dto.base_status !== mark.status
        ) {
          throw new DomainException(
            ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
            'This mark changed since you reviewed it; reload and review',
            {
              current_version_no: mark.versionNo,
              current_status: mark.status,
            },
          );
        }
        return appendRegisterCorrection(
          this.prisma,
          actorId,
          scope,
          register,
          mark,
          dto,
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
