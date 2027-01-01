import { Injectable } from '@nestjs/common';
import { SCHOOL_ROLES } from '../auth/role-grants/first-school-role.catalogue';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertSchoolInScope,
  type RequisitionActor,
} from './recruitment-requisition-model.helper';
import type {
  RecruitmentStaffCandidatePageDto,
  RecruitmentStaffCandidateQueryDto,
} from './recruitment-staff-candidate.dto';

/**
 * features/feature-32-recruitment.md (PROVISIONAL): the staff of one school a
 * reviewer or a declared conflict is picked from: live staff role grants of
 * that school, by name only. The school narrows the rows and the cursor.
 */
@Injectable()
export class RecruitmentStaffCandidatesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    actor: RequisitionActor,
    query: RecruitmentStaffCandidateQueryDto,
  ): Promise<RecruitmentStaffCandidatePageDto> {
    assertSchoolInScope(actor, query.organization_id);
    const limit = query.limit ?? 25;
    const now = new Date();
    const rows = await this.prisma.access_grants.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: query.organization_id,
        scope_kind: 'SCHOOL',
        status: 'ACTIVE',
        role: { in: [...SCHOOL_ROLES] },
        effective_from: { lte: now },
        OR: [{ effective_to: null }, { effective_to: { gt: now } }],
        ...(query.after ? { principal_id: { gt: query.after } } : {}),
      },
      select: { principal_id: true },
      distinct: ['principal_id'],
      orderBy: { principal_id: 'asc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit).map((row) => row.principal_id as string);
    const people = await this.prisma.profiles.findMany({
      where: { tenant_id: actor.tenantId, id: { in: page } },
      select: { id: true, full_name: true },
      take: limit,
    });
    const names = new Map(
      people.map((person) => [person.id, person.full_name]),
    );
    return {
      pagination: 'LIVE_KEYSET',
      data: page
        .filter((id) => names.has(id))
        .map((id) => ({ id, name: names.get(id) || 'Name not recorded' })),
      next_after: rows.length > limit ? page[page.length - 1] : null,
    };
  }
}
