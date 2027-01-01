import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  lockGrantedStaff,
  linkedStaff,
  requireStaffInHeldSchool,
  STAFF_RECORD_BOUND,
} from './research-staff-records-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';

/** FR-034: record and list the conflicts supervision and examination read. */
@Injectable()
export class UniversityResearchConflictsService {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    context: UniversityAuthorizationContext,
    staffId: string,
    personId: string,
  ) {
    // A uuid has two spellings of letter case and both name one record.
    if (personId.toLowerCase() === staffId.toLowerCase()) {
      throw new BadRequestException('A conflict needs two different people');
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const staff = await lockGrantedStaff(tx, context, staffId);
        if (linkedStaff(staff, context.userId))
          throw new ForbiddenException(
            'A different holder must declare a conflict',
          );
        const inSchool = {
          id: personId,
          tenant_id: context.tenantId,
          organization_id: staff.organization_id,
          deleted_at: null,
        };
        const person =
          (await tx.students.findFirst({
            where: inSchool,
            select: { id: true },
          })) ??
          (await tx.staff.findFirst({
            where: inSchool,
            select: { id: true },
          }));
        if (!person) throw new NotFoundException('Person not found');
        const scope = {
          tenant_id: context.tenantId,
          organization_id: staff.organization_id,
          staff_id: staff.id,
        };
        const same = await tx.supervisor_conflict_declarations.findFirst({
          where: { ...scope, person_id: personId },
        });
        if (same) return same;
        const held = await tx.supervisor_conflict_declarations.count({
          where: scope,
        });
        if (held >= STAFF_RECORD_BOUND) {
          throw new DomainException(
            ErrorCode.RESEARCH_CAPACITY_EXCEEDED,
            'This staff record holds the most declarations it can',
          );
        }
        const row = await tx.supervisor_conflict_declarations.create({
          data: { ...scope, person_id: personId },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: context.tenantId,
            school_id: staff.organization_id,
            user_id: context.userId,
            action: 'research.supervisor_conflict.recorded',
            resource_type: 'supervisor_conflict_declaration',
            resource_id: row.id,
            status: 'success',
          },
        });
        return row;
      });
    } catch (error) {
      // The unique key carries no school: a row kept from an earlier school.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new DomainException(
          ErrorCode.RESEARCH_INTENT_CONFLICT,
          'This declaration cannot be recorded',
        );
      }
      throw error;
    }
  }

  async list(context: UniversityAuthorizationContext, staffId: string) {
    const staff = await requireStaffInHeldSchool(this.prisma, context, staffId);
    const data = await this.prisma.supervisor_conflict_declarations.findMany({
      where: {
        tenant_id: context.tenantId,
        organization_id: staff.organization_id,
        staff_id: staff.id,
      },
      orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
      take: STAFF_RECORD_BOUND,
    });
    return { data };
  }
}
