import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { CourseCataloguePageQueryDto } from './dto/university-course-catalogue.dto';
import {
  countPublishedCourses,
  publishedCourseWhere,
} from './university-course-count.helper';
import { draftView, type CourseActor } from './university-course-writer.helper';

const page = <T extends { id: string }>(rows: T[], limit: number) => ({
  rows: rows.slice(0, limit),
  next_cursor: rows.length > limit ? rows[limit - 1].id : null,
});

const LIVE_KEYSET = 'LIVE_KEYSET';

/** Feature 88 FR-025: the reads of the course catalogue screen. */
@Injectable()
export class UniversityCourseCatalogueReadService {
  constructor(private readonly prisma: PrismaService) {}

  async courses(actor: CourseActor, query: CourseCataloguePageQueryDto) {
    const limit = query.limit ?? 100;
    const filter = {
      schools: actor.schools,
      ...(query.department_id && { departmentIds: [query.department_id] }),
    };
    const all = publishedCourseWhere(actor.tenantId, filter);
    delete all.retired_at;
    const [found, published, drafts, retired] = await Promise.all([
      this.prisma.university_courses.findMany({
        where: { ...all, ...(query.cursor && { id: { gt: query.cursor } }) },
        orderBy: { id: 'asc' },
        take: limit + 1,
      }),
      countPublishedCourses(this.prisma, actor.tenantId, filter),
      this.prisma.university_course_versions.count({
        where: this.openDrafts(actor, query.department_id),
      }),
      this.prisma.university_courses.count({
        where: { ...all, retired_at: { not: null } },
      }),
    ]);
    const { rows, next_cursor } = page(found, limit);
    const versions = await this.prisma.university_course_versions.groupBy({
      by: ['course_id'],
      where: {
        tenant_id: actor.tenantId,
        state: 'published',
        course_id: { in: rows.map((row) => row.id) },
      },
      _max: { version: true },
    });
    const version = new Map(
      versions.map((row) => [row.course_id, row._max.version ?? 1]),
    );
    return {
      items: rows.map((row) => ({
        id: row.id,
        department_id: row.department_id,
        code: row.code,
        name: row.name,
        description: row.description,
        credits: row.credits,
        lecture_hours: row.lecture_hours ?? 0,
        lab_hours: row.lab_hours ?? 0,
        tutorial_hours: row.tutorial_hours ?? 0,
        state: row.retired_at ? 'retired' : 'published',
        version: version.get(row.id) ?? 1,
      })),
      next_cursor,
      counts: { published, drafts, retired },
      pagination: LIVE_KEYSET,
    };
  }

  async drafts(actor: CourseActor, query: CourseCataloguePageQueryDto) {
    const limit = query.limit ?? 100;
    const found = await this.prisma.university_course_versions.findMany({
      where: {
        ...this.openDrafts(actor, query.department_id),
        ...(query.cursor && { id: { gt: query.cursor } }),
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const { rows, next_cursor } = page(found, limit);
    return {
      items: rows.map((row) => draftView(row, actor.userId)),
      next_cursor,
      pagination: LIVE_KEYSET,
    };
  }

  async departments(actor: CourseActor, query: CourseCataloguePageQueryDto) {
    const limit = query.limit ?? 100;
    const found = await this.prisma.academic_departments.findMany({
      where: {
        tenant_id: actor.tenantId,
        faculties: { organization_id: { in: [...actor.schools] } },
        ...(query.cursor && { id: { gt: query.cursor } }),
      },
      select: { id: true, code: true, name: true },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const { rows, next_cursor } = page(found, limit);
    return { items: rows, next_cursor, pagination: LIVE_KEYSET };
  }

  private openDrafts(actor: CourseActor, departmentId?: string) {
    return {
      tenant_id: actor.tenantId,
      organization_id: { in: [...actor.schools] },
      state: 'draft',
      ...(departmentId && { department_id: departmentId }),
    };
  }
}
