/**
 * J071 FR-026: what the registration screen picks from. A holder of the submit
 * grant at the school reads one page of its learners, academic years or
 * published offerings; nothing of another school.
 */
import { BadRequestException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type {
  RegistrationChoiceDto,
  RegistrationChoicesQueryDto,
} from './dto/tertiary-registration-choices.dto';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityRegistrationGrantGate } from './university-registration-grant.helper';

const PAGE = 50;
const MAX_PUBLISHED = 2000;

@Injectable()
export class TertiaryRegistrationChoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: UniversityRegistrationGrantGate,
  ) {}

  list(
    context: UniversityAuthorizationContext,
    query: RegistrationChoicesQueryDto,
  ) {
    const page = query.page ?? 1;
    const window = { skip: (page - 1) * PAGE, take: PAGE + 1 };
    return this.prisma.$transaction(async (tx) => {
      await this.grants.require(tx, context, query.schoolId);
      const rows = await this.rows(tx, context.tenantId, query, window);
      return {
        items: rows.slice(0, PAGE),
        page,
        hasMore: rows.length > PAGE,
      };
    });
  }

  private async rows(
    tx: Prisma.TransactionClient,
    tenantId: string,
    query: RegistrationChoicesQueryDto,
    window: { skip: number; take: number },
  ): Promise<RegistrationChoiceDto[]> {
    const school = { tenant_id: tenantId, organization_id: query.schoolId };
    if (query.kind === 'learners') {
      const learners = await tx.students.findMany({
        where: { ...school, deleted_at: null },
        orderBy: [{ admission_number: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          admission_number: true,
          first_name: true,
          last_name: true,
        },
        ...window,
      });
      return learners.map((s) => ({
        id: s.id,
        label: `${s.admission_number} · ${s.first_name} ${s.last_name}`,
      }));
    }
    if (query.kind === 'academic-years') {
      const years = await tx.academic_years.findMany({
        where: { tenant_id: tenantId },
        orderBy: [{ start_date: 'desc' }, { id: 'asc' }],
        select: { id: true, name: true },
        ...window,
      });
      return years.map((y) => ({ id: y.id, label: y.name }));
    }
    return this.offerings(tx, school, query.academicYearId, window);
  }

  private async offerings(
    tx: Prisma.TransactionClient,
    school: { tenant_id: string; organization_id: string },
    academicYearId: string | undefined,
    window: { skip: number; take: number },
  ): Promise<RegistrationChoiceDto[]> {
    if (!academicYearId) {
      throw new BadRequestException('Choose an academic year first');
    }
    const published = await tx.tertiary_offering_publications.findMany({
      where: school,
      distinct: ['offering_id'],
      select: { offering_id: true },
      take: MAX_PUBLISHED + 1,
    });
    if (published.length > MAX_PUBLISHED) {
      throw new BadRequestException('Too many published offerings to list');
    }
    const offerings = await tx.course_offerings.findMany({
      where: {
        ...school,
        academic_year_id: academicYearId,
        id: { in: published.map((p) => p.offering_id) },
      },
      orderBy: [{ semester: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        semester: true,
        courses: { select: { course_code: true, course_name: true } },
      },
      ...window,
    });
    return offerings.map((o) => ({
      id: o.id,
      label: `${o.courses?.course_code ?? ''} ${o.courses?.course_name ?? ''} · semester ${o.semester}`,
      semester: o.semester,
    }));
  }
}
