import { BadRequestException, Injectable } from '@nestjs/common';
import {
  qualificationRows,
  reviewQualification,
} from './research-qualification-review.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { SupervisorChoicesQuery } from './dto/university-research-supervisor-records.dto';
import { supervisorChoices } from './research-supervisor-choices.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { RecordSupervisorQualificationDto } from './dto/university-research-supervisor-records.dto';
import {
  lockStaffRecord,
  requireStaffInHeldSchool,
  STAFF_RECORD_BOUND,
} from './research-staff-records-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';

/** FR-033: record, end and list the qualifications a supervision rule reads. */
@Injectable()
export class UniversityResearchQualificationsService {
  constructor(private readonly prisma: PrismaService) {}

  choices(
    context: UniversityAuthorizationContext,
    query: SupervisorChoicesQuery,
  ) {
    return supervisorChoices(this.prisma, context, query);
  }

  async record(
    context: UniversityAuthorizationContext,
    staffId: string,
    dto: RecordSupervisorQualificationDto,
  ) {
    const code = dto.code.trim();
    const validFrom = new Date(dto.valid_from);
    const validTo = dto.valid_to ? new Date(dto.valid_to) : null;
    // ISO-8601 has forms (week and ordinal dates) that Date cannot read.
    if (Number.isNaN(validFrom.getTime() + (validTo?.getTime() ?? 0))) {
      throw new BadRequestException('A date could not be read');
    }
    if (!code || validFrom.getTime() >= Date.now()) {
      throw new BadRequestException('A code and a past start are required');
    }
    if (validTo && validTo <= validFrom) {
      throw new BadRequestException('The end must be after the start');
    }
    return this.prisma.$transaction(async (tx) => {
      const staff = await requireStaffInHeldSchool(tx, context, staffId);
      if (
        [staff.user_id, staff.profile_id].some(
          (id) => id?.toLowerCase() === context.userId.toLowerCase(),
        )
      ) {
        throw new DomainException(
          ErrorCode.RESEARCH_CONFLICT_OF_INTEREST,
          'You cannot record your own qualification',
        );
      }
      await lockStaffRecord(tx, context.tenantId, staff.id);
      const scope = {
        tenant_id: context.tenantId,
        organization_id: staff.organization_id,
        staff_id: staff.id,
      };
      const rows = await qualificationRows(tx, scope);
      const same = rows.find(
        (row) =>
          row.code === code && row.valid_from.getTime() === validFrom.getTime(),
      );
      if (same) {
        if (same.valid_to?.getTime() === validTo?.getTime()) return same;
        throw new DomainException(
          ErrorCode.RESEARCH_INTENT_CONFLICT,
          'This qualification already has another end',
        );
      }
      const held = rows.length;
      if (held >= STAFF_RECORD_BOUND) {
        throw new DomainException(
          ErrorCode.RESEARCH_CAPACITY_EXCEEDED,
          'This staff record holds the most qualifications it can',
        );
      }
      const row = await tx.research_qualification_drafts.create({
        data: {
          ...scope,
          drafted_by: context.userId,
          code,
          valid_from: validFrom,
          valid_to: validTo,
        },
      });
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: context.tenantId,
          school_id: staff.organization_id,
          user_id: context.userId,
          action: 'research.supervisor_qualification.drafted',
          resource_type: 'staff_research_qualification',
          resource_id: row.id,
          status: 'success',
        },
      });
      return { ...row, pending: true };
    });
  }

  approve(
    context: UniversityAuthorizationContext,
    staffId: string,
    id: string,
  ) {
    return this.prisma.$transaction((tx) =>
      reviewQualification(tx, context, staffId, id),
    );
  }
  end(
    context: UniversityAuthorizationContext,
    staffId: string,
    id: string,
    reason: string,
  ) {
    if (!reason.trim()) throw new BadRequestException('Reason required');
    return this.prisma.$transaction((tx) =>
      reviewQualification(tx, context, staffId, id, reason),
    );
  }
  async list(context: UniversityAuthorizationContext, staffId: string) {
    const staff = await requireStaffInHeldSchool(this.prisma, context, staffId);
    const data = await qualificationRows(this.prisma, {
      tenant_id: context.tenantId,
      organization_id: staff.organization_id,
      staff_id: staff.id,
    });
    return { data };
  }
}
