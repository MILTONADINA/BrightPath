import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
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
      if (staff.user_id === context.userId) {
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
      const same = await tx.staff_research_qualifications.findFirst({
        where: { ...scope, code, valid_from: validFrom },
      });
      if (same) {
        // An ended row is never revived by a replay.
        if (same.valid_to?.getTime() === validTo?.getTime()) return same;
        throw new DomainException(
          ErrorCode.RESEARCH_INTENT_CONFLICT,
          'This qualification is already recorded with another end',
        );
      }
      const held = await tx.staff_research_qualifications.count({
        where: scope,
      });
      if (held >= STAFF_RECORD_BOUND) {
        throw new DomainException(
          ErrorCode.RESEARCH_CAPACITY_EXCEEDED,
          'This staff record holds the most qualifications it can',
        );
      }
      const row = await tx.staff_research_qualifications.create({
        data: { ...scope, code, valid_from: validFrom, valid_to: validTo },
      });
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: context.tenantId,
          school_id: staff.organization_id,
          user_id: context.userId,
          action: 'research.supervisor_qualification.recorded',
          resource_type: 'staff_research_qualification',
          resource_id: row.id,
          status: 'success',
        },
      });
      return row;
    });
  }

  /** Sets the end to now, once. A repeat returns the ended row unchanged. */
  async end(
    context: UniversityAuthorizationContext,
    staffId: string,
    qualificationId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const staff = await requireStaffInHeldSchool(tx, context, staffId);
      await lockStaffRecord(tx, context.tenantId, staff.id);
      const scope = {
        tenant_id: context.tenantId,
        organization_id: staff.organization_id,
      };
      const row = await tx.staff_research_qualifications.findFirst({
        where: { ...scope, id: qualificationId, staff_id: staff.id },
      });
      if (!row) throw new NotFoundException('Qualification not found');
      const now = new Date();
      if (row.valid_to && row.valid_to <= now) return row;
      const ended = await tx.staff_research_qualifications.update({
        where: { ...scope, id: row.id },
        data: { valid_to: now },
      });
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: context.tenantId,
          school_id: staff.organization_id,
          user_id: context.userId,
          action: 'research.supervisor_qualification.ended',
          resource_type: 'staff_research_qualification',
          resource_id: row.id,
          status: 'success',
        },
      });
      return ended;
    });
  }

  async list(context: UniversityAuthorizationContext, staffId: string) {
    const staff = await requireStaffInHeldSchool(this.prisma, context, staffId);
    const data = await this.prisma.staff_research_qualifications.findMany({
      where: {
        tenant_id: context.tenantId,
        organization_id: staff.organization_id,
        staff_id: staff.id,
      },
      orderBy: [{ valid_from: 'desc' }, { id: 'asc' }],
      take: STAFF_RECORD_BOUND,
    });
    return { data };
  }
}
