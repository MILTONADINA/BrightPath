import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { afterCursor, commPage } from './audiences/comm-keyset.helper';
import type {
  RecipientGuardianCandidateListDto,
  RecipientLearnerCandidatePageDto,
  RecipientLearnerCandidateQueryDto,
} from './dto/comm-recipient-link-candidate.dto';
import { RecipientLinkService } from './recipient-link.service';

/** A learner has a handful of guardians; the bound keeps the read finite. */
const GUARDIAN_LIMIT = 100;

/**
 * features/feature-09 FR-015 (J009): the learner and guardian a link is picked
 * from, so no id is typed. Names only: no contact or health detail leaves here.
 * The scope is the caller's school scope as the guard resolved it.
 */
@Injectable()
export class RecipientLinkCandidatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly links: RecipientLinkService,
  ) {}

  async learners(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: RecipientLearnerCandidateQueryDto,
  ): Promise<RecipientLearnerCandidatePageDto> {
    const limit = query.limit ?? 25;
    const search = query.search?.trim();
    const contains = { contains: search, mode: 'insensitive' as const };
    const where: Prisma.studentsWhereInput = {
      tenant_id: tenantId,
      deleted_at: null,
      ...(scope.tenantWide
        ? {}
        : { organization_id: { in: scope.organizationIds } }),
      ...(search
        ? {
            OR: [
              { first_name: contains },
              { last_name: contains },
              { admission_number: contains },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.students.findMany({
        where,
        orderBy: [{ last_name: 'asc' }, { first_name: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          first_name: true,
          last_name: true,
          admission_number: true,
        },
        ...afterCursor(query.cursor),
        take: limit + 1,
      }),
      this.prisma.students.count({ where }),
    ]);
    const page = commPage(rows, total, limit, (row) => row.id);
    return {
      ...page,
      items: page.items.map((row) => ({
        id: row.id,
        name: `${row.first_name} ${row.last_name}`,
        admission_number: row.admission_number,
      })),
    };
  }

  async guardians(
    tenantId: string,
    scope: ActorOrganizationScope,
    learnerId: string,
  ): Promise<RecipientGuardianCandidateListDto> {
    await this.links.assertLearnerInScope(tenantId, learnerId, scope);
    const rows = await this.prisma.guardians.findMany({
      where: {
        tenant_id: tenantId,
        student_guardians: {
          some: { student_id: learnerId, tenant_id: tenantId },
        },
      },
      orderBy: [{ last_name: 'asc' }, { first_name: 'asc' }, { id: 'asc' }],
      select: { id: true, first_name: true, last_name: true },
      take: GUARDIAN_LIMIT,
    });
    return {
      items: rows.map((row) => ({
        id: row.id,
        name: `${row.first_name} ${row.last_name}`,
      })),
    };
  }
}
