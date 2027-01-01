/** The paged lists every reference of a record is picked from. */
import { Injectable } from '@nestjs/common';
import {
  boundedLimit,
  idCursor,
  keysetPage,
  type InstitutionRulesContext,
} from '../../institution-rules/institution-rules-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  UniversityRecordChoiceDto,
  UniversityRecordChoicePageDto,
  UniversityRecordChoiceQueryDto,
} from './dto/university-records.dto';

@Injectable()
export class UniversityRecordChoicesService {
  constructor(private readonly prisma: PrismaService) {}

  async page(
    ctx: InstitutionRulesContext,
    query: UniversityRecordChoiceQueryDto,
  ): Promise<UniversityRecordChoicePageDto> {
    const limit = boundedLimit(query.limit);
    const rows = await this.rows(ctx, query, limit + 1);
    const page = keysetPage(rows, limit, (row) => row.id);
    return {
      items: page.items,
      next_cursor: page.next_cursor,
      pagination: 'LIVE_KEYSET',
    };
  }

  private async rows(
    ctx: InstitutionRulesContext,
    { kind, cursor }: UniversityRecordChoiceQueryDto,
    take: number,
  ): Promise<UniversityRecordChoiceDto[]> {
    const leaf = {
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
    };
    if (kind === 'staff' || kind === 'students') {
      const after = idCursor(cursor);
      const where = {
        ...leaf,
        deleted_at: null,
        ...(after ? { id: { gt: after } } : {}),
      };
      const orderBy = { id: 'asc' as const };
      if (kind === 'students') {
        const students = await this.prisma.students.findMany({
          where,
          orderBy,
          take,
          select: {
            id: true,
            admission_number: true,
            first_name: true,
            last_name: true,
          },
        });
        return students.map((s) => ({
          id: s.id,
          name: `${s.admission_number} ${s.first_name} ${s.last_name}`,
        }));
      }
      const staff = await this.prisma.staff.findMany({
        where,
        orderBy,
        take,
        select: { id: true, staff_number: true, profile_id: true },
      });
      const profiles = await this.prisma.profiles.findMany({
        where: {
          tenant_id: ctx.tenantId,
          id: {
            in: staff.flatMap((s) => (s.profile_id ? [s.profile_id] : [])),
          },
        },
        select: { id: true, full_name: true },
        take,
      });
      return staff.map((s) => ({
        id: s.id,
        name: [
          s.staff_number,
          profiles.find((p) => p.id === s.profile_id)?.full_name,
        ]
          .filter(Boolean)
          .join(' '),
      }));
    }
    if (kind === 'requirements') {
      const after = idCursor(cursor);
      const versions = await this.prisma.tertiary_course_versions.findMany({
        where: {
          ...leaf,
          prerequisites: { isEmpty: false },
          ...(after ? { id: { gt: after } } : {}),
        },
        orderBy: { id: 'asc' },
        take,
        select: {
          id: true,
          course_key: true,
          version: true,
          prerequisites: true,
        },
      });
      return versions.map((v) => ({
        id: v.id,
        name: `${v.course_key} version ${v.version}`,
        prerequisites: v.prerequisites,
      }));
    }
    // Keys, not rows: one choice per programme or course.
    const after = cursor ? { gt: cursor } : undefined;
    if (kind === 'programmes') {
      const rows = await this.prisma.tertiary_programme_versions.findMany({
        where: { ...leaf, programme_key: after },
        distinct: ['programme_key'],
        orderBy: { programme_key: 'asc' },
        select: { programme_key: true },
        take,
      });
      return rows.map((r) => ({ id: r.programme_key, name: r.programme_key }));
    }
    const courses = await this.prisma.tertiary_course_versions.findMany({
      where: { ...leaf, course_key: after },
      distinct: ['course_key'],
      orderBy: { course_key: 'asc' },
      select: { course_key: true },
      take,
    });
    return courses.map((r) => ({ id: r.course_key, name: r.course_key }));
  }
}
