import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ListEnrolmentMembershipsQueryDto } from './dto/list-enrolment-memberships-query.dto';

/** More versions of one cohort than this is a fault, not a list to cut short. */
const VERSION_CEILING = 500;
const dateOnly = (value: Date) => value.toISOString().slice(0, 10);

/**
 * Feature 31 FR-042: the memberships of one cohort, across its versions, as a
 * keyset page. Every query carries the tenant and the school of the cohort, and
 * the cohort must lie in a school the guard admitted.
 */
@Injectable()
export class EnrolmentMembershipListService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    tenantId: string,
    schools: readonly string[],
    query: ListEnrolmentMembershipsQueryDto,
  ) {
    const cohort = await this.prisma.academic_cohort_versions.findFirst({
      where: {
        id: query.cohort_version_id,
        tenant_id: tenantId,
        organization_id: { in: [...schools] },
      },
      select: { organization_id: true, cohort_key: true },
    });
    if (!cohort) {
      throw new NotFoundException('Cohort version not found at this school');
    }
    const school = {
      tenant_id: tenantId,
      organization_id: cohort.organization_id,
    };
    const versions = await this.prisma.academic_cohort_versions.findMany({
      where: { ...school, cohort_key: cohort.cohort_key },
      select: { id: true },
      take: VERSION_CEILING + 1,
    });
    if (versions.length > VERSION_CEILING) {
      throw new InternalServerErrorException(
        'Too many cohort versions to list',
      );
    }
    const limit = query.limit ?? 50;
    const rows = await this.prisma.enrolment_memberships.findMany({
      where: {
        ...school,
        cohort_version_id: { in: versions.map((version) => version.id) },
        status: 'active',
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      select: {
        id: true,
        learner_id: true,
        cohort_version_id: true,
        effective_from: true,
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    const [learners, ends] = await Promise.all([
      this.prisma.students.findMany({
        where: {
          ...school,
          id: { in: page.map((row) => row.learner_id) },
          deleted_at: null,
        },
        select: {
          id: true,
          first_name: true,
          last_name: true,
          admission_number: true,
        },
        take: limit,
      }),
      this.prisma.enrolment_membership_ends.findMany({
        where: { ...school, membership_id: { in: page.map((row) => row.id) } },
        select: { membership_id: true, ended_on: true },
        take: limit,
      }),
    ]);
    const named = new Map(learners.map((learner) => [learner.id, learner]));
    const ended = new Map(ends.map((end) => [end.membership_id, end.ended_on]));
    const hasMore = rows.length > limit;
    return {
      pagination: 'LIVE_KEYSET' as const,
      data: page.map((row) => {
        const learner = named.get(row.learner_id);
        const endedOn = ended.get(row.id);
        return {
          id: row.id,
          learner_id: row.learner_id,
          cohort_version_id: row.cohort_version_id,
          first_name: learner?.first_name ?? null,
          last_name: learner?.last_name ?? null,
          admission_number: learner?.admission_number ?? null,
          effective_from: dateOnly(row.effective_from),
          ended_on: endedOn ? dateOnly(endedOn) : null,
        };
      }),
      meta: {
        limit,
        hasMore,
        nextCursor: hasMore ? page[page.length - 1].id : null,
      },
    };
  }
}
