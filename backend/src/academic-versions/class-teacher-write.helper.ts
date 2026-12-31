/**
 * Feature 31 FR-001.c: the one write of a section's class teacher. The person
 * is matched inside the same query the staff choices answer from, so stale
 * employment refuses the write (BP-ACADEMIC-ASSIGNMENT-AC-001). Backend Prisma
 * bypasses RLS: every query carries tenant and school.
 */
import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { eligibleStaffWhere } from './academic-setup-reads.helper';
import {
  academicIntentDigest,
  assertSameIntentDigest,
  rethrowAcademicWriteError,
  toDbDate,
} from './academic-version-common.helper';

export interface ClassTeacherActor {
  tenantId: string;
  organizationId: string;
  actorId: string;
}

/** One answer for every refused section and person: no oracle. */
export function classTeacherNotFound(): NotFoundException {
  return new NotFoundException('Class section or staff member not found');
}

/** The active sections of one school, through their class or programme. */
export function schoolSectionWhere(
  tenantId: string,
  organizationId: string,
): Prisma.class_sectionsWhereInput {
  const school = { tenant_id: tenantId, organization_id: organizationId };
  return {
    tenant_id: tenantId,
    is_active: true,
    OR: [{ classes: { is: school } }, { programs: { is: school } }],
  };
}

export interface ClassTeacherWritten {
  section_id: string;
  teacher_staff_id: string | null;
}

/** One reviewed action: the same key and effect answer the first result. */
export interface ClassTeacherIntent {
  id: string;
  operation: 'CLASS_TEACHER_ASSIGN' | 'CLASS_TEACHER_CLEAR';
  /** What the caller asked for; the intent id is not part of it. */
  effect: object;
}

/**
 * `person` narrows the eligible staff; null clears the class teacher. The
 * released import route names no intent; the class teacher routes do.
 */
export async function writeClassTeacher(
  prisma: PrismaService,
  { tenantId, organizationId, actorId }: ClassTeacherActor,
  sectionId: string,
  person: Prisma.staffWhereInput | null,
  intent?: ClassTeacherIntent,
): Promise<ClassTeacherWritten> {
  const where = {
    AND: [schoolSectionWhere(tenantId, organizationId), { id: sectionId }],
    tenant_id: tenantId,
  };
  const key = intent && {
    tenant_id: tenantId,
    organization_id: organizationId,
    operation: intent.operation,
    idempotency_key: intent.id,
  };
  const digest = intent ? academicIntentDigest(intent.effect) : '';
  const write = async (tx: Prisma.TransactionClient) => {
    if (key) {
      const previous = await tx.academic_effect_intents.findFirst({
        where: key,
        select: { effect_digest: true, response: true },
      });
      if (previous) {
        assertSameIntentDigest(previous.effect_digest, digest);
        return replayed(previous.response);
      }
    }
    const section = await tx.class_sections.findFirst({
      where,
      select: { class_teacher_id: true },
    });
    if (!section) throw classTeacherNotFound();
    const previous = section.class_teacher_id;
    let staffId: string | null = null;
    if (person) {
      const today = toDbDate(await resolveTenantLocalDate(tx, tenantId));
      const staff = await tx.staff.findFirst({
        where: {
          AND: [eligibleStaffWhere(tenantId, organizationId, today), person],
        },
        select: { id: true },
      });
      if (!staff) throw classTeacherNotFound();
      staffId = staff.id;
    }
    const written = await tx.class_sections.updateMany({
      where,
      data: { class_teacher_id: staffId },
    });
    if (written.count !== 1) throw classTeacherNotFound();
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        school_id: organizationId,
        user_id: actorId,
        action: staffId
          ? 'academic.class_teacher.assigned'
          : 'academic.class_teacher.cleared',
        resource_type: 'class_section',
        resource_id: sectionId,
        changes: {
          previous_staff_id: previous,
          staff_id: staffId,
        },
        status: 'success',
      },
    });
    const response = { section_id: sectionId, teacher_staff_id: staffId };
    if (key) {
      await tx.academic_effect_intents.create({
        data: { ...key, actor_id: actorId, effect_digest: digest, response },
      });
    }
    return response;
  };
  try {
    return await prisma.$transaction(write);
  } catch (error) {
    // A concurrent twin won the key: the retry replays its answer.
    return rethrowAcademicWriteError(error, 'The class teacher');
  }
}

/** Validate the stored answer instead of trusting JSON with a type cast. */
function replayed(value: Prisma.JsonValue): ClassTeacherWritten {
  if (
    value === null ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    typeof value.section_id !== 'string' ||
    (value.teacher_staff_id !== null &&
      typeof value.teacher_staff_id !== 'string')
  ) {
    throw new Error('Invalid class teacher intent response');
  }
  return {
    section_id: value.section_id,
    teacher_staff_id: value.teacher_staff_id,
  };
}
