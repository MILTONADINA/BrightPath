import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { ConsentClassCheckDto } from './dto/consent-class-check.dto';
import { liveGuardianLinks } from './consent-guardian-links.helper';

const PAGE = 100;

export interface ConsentCheckScope {
  tenantId: string;
  schoolId: string;
}

/**
 * Feature 83 FR-020 (J074): yes or no per learner and purpose for the current
 * learners of one class. Never asked and refused look the same, and no reason,
 * answering person, date or note is read out. Every query carries the tenant
 * and the school because the backend bypasses RLS. Nothing is written.
 */
@Injectable()
export class ConsentClassCheckService {
  constructor(private readonly prisma: PrismaService) {}

  async classes({ tenantId, schoolId }: ConsentCheckScope, cursor?: string) {
    const rows = await this.prisma.class_sections.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
        classes: { organization_id: schoolId },
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      select: { id: true, name: true, classes: { select: { name: true } } },
      orderBy: { id: 'asc' },
      take: PAGE + 1,
    });
    const page = rows.slice(0, PAGE);
    return {
      pagination: 'LIVE_KEYSET' as const,
      data: page.map((row) => ({
        id: row.id,
        name: [row.classes?.name, row.name].filter(Boolean).join(' '),
      })),
      next_cursor: rows.length > PAGE ? page[page.length - 1].id : null,
    };
  }

  /** The purposes a parent of this school's learners has ever been asked. */
  async purposes({ tenantId, schoolId }: ConsentCheckScope) {
    const rows = await this.prisma.parental_consents.findMany({
      where: {
        tenant_id: tenantId,
        students: { tenant_id: tenantId, organization_id: schoolId },
      },
      select: { consent_type: true },
      distinct: ['consent_type'],
      orderBy: { consent_type: 'asc' },
      take: PAGE,
    });
    return { data: [...new Set(rows.map((row) => row.consent_type))] };
  }

  async check(
    { tenantId, schoolId }: ConsentCheckScope,
    dto: ConsentClassCheckDto,
  ) {
    const section = await this.prisma.class_sections.findFirst({
      where: {
        id: dto.class_section_id,
        tenant_id: tenantId,
        classes: { organization_id: schoolId },
      },
      select: { id: true },
    });
    if (!section) throw new NotFoundException('Class not found');
    const limit = dto.limit ?? 50;
    const enrolled = await this.prisma.student_enrollments.findMany({
      where: {
        tenant_id: tenantId,
        class_section_id: section.id,
        status: { in: ENROLLED_STATUSES },
        deleted_at: null,
        academic_years: { is_current: true },
        students: { organization_id: schoolId, deleted_at: null },
        ...(dto.cursor ? { student_id: { gt: dto.cursor } } : {}),
      },
      select: {
        student_id: true,
        students: {
          select: {
            first_name: true,
            middle_name: true,
            last_name: true,
            admission_number: true,
          },
        },
      },
      distinct: ['student_id'],
      orderBy: { student_id: 'asc' },
      take: limit + 1,
    });
    const learners = enrolled.slice(0, limit);
    const consented = await this.consented(
      tenantId,
      learners.map((row) => row.student_id),
      dto.purposes,
    );
    return {
      data: learners.map(({ student_id, students }) => ({
        student_id,
        full_name: [
          students.first_name,
          students.middle_name,
          students.last_name,
        ]
          .filter(Boolean)
          .join(' '),
        admission_number: students.admission_number,
        answers: dto.purposes.map((purpose) => ({
          purpose,
          consented: consented.has(`${student_id}\n${purpose}`),
        })),
      })),
      next_cursor:
        enrolled.length > limit
          ? learners[learners.length - 1].student_id
          : null,
    };
  }

  /** Granted through a live guardian link and refused by no one. */
  private async consented(
    tenantId: string,
    studentIds: string[],
    purposes: string[],
  ): Promise<Set<string>> {
    const where = {
      tenant_id: tenantId,
      student_id: { in: studentIds },
      consent_type: { in: purposes },
    };
    const links = await liveGuardianLinks(this.prisma, tenantId, studentIds);
    // One row per learner and purpose, so no number of parents cuts an answer.
    const pairs = (granted: boolean, recordedBy: object = {}) =>
      this.prisma.parental_consents.findMany({
        where: { ...where, ...recordedBy, granted },
        select: { student_id: true, consent_type: true },
        distinct: ['student_id', 'consent_type'],
        take: studentIds.length * purposes.length,
      });
    const [granted, refused] = await Promise.all([
      links.length === 0
        ? []
        : pairs(true, {
            OR: links.map(({ studentId, userId }) => ({
              student_id: studentId,
              parent_id: userId,
            })),
          }),
      pairs(false),
    ]);
    const no = new Set(
      refused.map((row) => `${row.student_id}\n${row.consent_type}`),
    );
    return new Set(
      granted
        .map((row) => `${row.student_id}\n${row.consent_type}`)
        .filter((key) => !no.has(key)),
    );
  }
}
