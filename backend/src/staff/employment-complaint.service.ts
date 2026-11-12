import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { supervisorMinimumView } from './employment-complaint.rules';
import {
  CreateEmploymentComplaintDto,
  ListEmploymentComplaintsQueryDto,
} from './dto/employment-complaint.dto';

const DEFAULT_LIMIT = 50;

/**
 * feature-16 FR-003 and US-16.1: protected complaint intake. A complaint is one
 * case per intake intent and is filed by the staff member who is the complainant.
 * Intake writes only the case and a value-free audit row: it never creates a
 * finding, sanction or external report (FR-003, FR-009, FR-016).
 */
@Injectable()
export class EmploymentComplaintService {
  constructor(private prisma: PrismaService) {}

  async submit(
    tenantId: string,
    dto: CreateEmploymentComplaintDto,
    actorUserId: string,
  ) {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const complainant = await tx.staff.findFirst({
            where: {
              tenant_id: tenantId,
              user_id: actorUserId,
              deleted_at: null,
            },
            select: { id: true, organization_id: true },
          });
          if (!complainant) {
            throw new BadRequestException('Staff member not found');
          }

          const replay = await tx.employment_complaints.findFirst({
            where: { tenant_id: tenantId, intent_id: dto.intent_id },
          });
          if (replay) {
            if (replay.complainant_staff_id === complainant.id) return replay;
            throw new ConflictException(
              'This intake intent was already used for a different complaint',
            );
          }

          const complaint = await tx.employment_complaints.create({
            data: {
              tenant_id: tenantId,
              organization_id: complainant.organization_id,
              complainant_staff_id: complainant.id,
              intent_id: dto.intent_id,
              category: dto.category,
              allegation_ref: dto.allegation_ref,
            },
          });
          await tx.audit_logs.create({
            data: {
              tenant_id: tenantId,
              user_id: actorUserId,
              action: 'employment_complaint.received',
              resource_type: 'staff',
              resource_id: complainant.id,
              school_id: complainant.organization_id,
              changes: { category: dto.category },
              status: 'success',
            },
          });
          return complaint;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('This intake intent was already recorded');
      }
      throw error;
    }
  }

  /**
   * Supervisor query: at most 100 cases per page, each reduced to the permitted
   * minimum. Scope is the school scope the guard resolved; an empty scope sees none.
   */
  async listForSupervisor(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: ListEmploymentComplaintsQueryDto,
  ) {
    const rows = await this.prisma.employment_complaints.findMany({
      where: {
        tenant_id: tenantId,
        ...(scope.tenantWide
          ? {}
          : { organization_id: { in: scope.organizationIds } }),
      },
      orderBy: [{ received_on: 'desc' }, { id: 'asc' }],
      skip: query.offset ?? 0,
      take: query.limit ?? DEFAULT_LIMIT,
    });
    return { items: rows.map(supervisorMinimumView) };
  }
}
