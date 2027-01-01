import { Injectable, Scope } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { LmsRecordAuthority } from './lms-record-authority.service';
import type { LmsRecordChoicesDto } from './lms-record.dto';

const PAGE = 100;

/** Every reference of the record screens is picked from one of these lists. */
@Injectable({ scope: Scope.REQUEST })
export class LmsRecordChoices {
  constructor(
    private readonly authority: LmsRecordAuthority,
    private readonly prisma: PrismaService,
  ) {}

  async list({ kind, courseId, after }: LmsRecordChoicesDto) {
    const { tenantId: tenant_id, schoolId } = this.authority.scope();
    const school = { tenant_id, organization_id: schoolId };
    const byId = { id: 'asc' as const };
    const id = after ? { gt: after } : undefined;
    let rows: { id: string; label: string }[] = [];
    if (kind === 'course') {
      const found = await this.prisma.courses.findMany({
        orderBy: byId,
        take: PAGE + 1,
        where: {
          tenant_id,
          id,
          course_offerings: { some: { ...school, is_active: true } },
        },
        select: { id: true, course_name: true },
      });
      rows = found.map((r) => ({ id: r.id, label: r.course_name }));
    } else if (kind === 'module' && courseId) {
      const offered = await this.prisma.course_offerings.findFirst({
        where: { ...school, course_id: courseId, is_active: true },
        select: { id: true },
      });
      const found = offered
        ? await this.prisma.course_units.findMany({
            orderBy: byId,
            take: PAGE + 1,
            where: { tenant_id, course_id: courseId, deleted_at: null, id },
            select: { id: true, unit_name: true },
          })
        : [];
      rows = found.map((r) => ({ id: r.id, label: r.unit_name }));
    } else if (kind === 'learner' && courseId) {
      // The value is the learner's signed-in person, which the record names.
      const found = await this.prisma.students.findMany({
        where: {
          ...school,
          deleted_at: null,
          profile_id: after ? { gt: after } : { not: null },
          course_enrollments: {
            some: { tenant_id, course_sections: { course_id: courseId } },
          },
        },
        orderBy: { profile_id: 'asc' },
        take: PAGE + 1,
        select: { profile_id: true, first_name: true, last_name: true },
      });
      rows = found.map((r) => ({
        id: r.profile_id!,
        label: `${r.first_name} ${r.last_name}`,
      }));
    } else if (kind === 'material') {
      const found = await this.prisma.course_materials.findMany({
        orderBy: byId,
        take: PAGE + 1,
        where: { ...school, id, material_type: { not: 'video' } },
        select: { id: true, title: true },
      });
      rows = found.map((r) => ({ id: r.id, label: r.title }));
    } else if (kind === 'measurement') {
      // Measurements are release-wide retained device evidence, not school data.
      const found = await this.prisma.lms_measurement_evidence.findMany({
        orderBy: byId,
        take: PAGE + 1,
        where: { id, passed: true },
        select: { id: true, journey: true, device_model: true, bytes: true },
      });
      rows = found.map((r) => ({
        id: r.id,
        label: `${r.journey} · ${r.device_model} · ${r.bytes} bytes`,
      }));
    }
    const items = rows.slice(0, PAGE);
    return {
      pagination: 'LIVE_KEYSET' as const,
      items,
      nextAfter: rows.length > PAGE ? items[items.length - 1].id : null,
    };
  }
}
