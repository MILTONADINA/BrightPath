import type { Prisma } from '@prisma/client';
import type {
  WorkloadAssignment,
  WorkloadRule,
} from '../academic/tertiary-registration.helper';

export interface OfferingLoad {
  creditHundredths: number;
  contactHundredths: number;
}

/** The newest rule version already in effect on `today`, or undefined fields when none is configured. */
export async function currentWorkloadRule(
  tx: Prisma.TransactionClient,
  leaf: { tenant_id: string; organization_id: string },
  today: Date,
): Promise<WorkloadRule> {
  const row = await tx.tertiary_workload_rule_versions.findFirst({
    where: { ...leaf, effective_from: { lte: today } },
    orderBy: { version: 'desc' },
  });
  return {
    version: row?.version ?? 0,
    maxCourses: row?.max_courses,
    maxCreditHundredths: row?.max_credit_hundredths,
  };
}

/** Assignments of one lecturer in the school, current and ended, as pure workload rows. */
export async function lecturerAssignments(
  tx: Prisma.TransactionClient,
  leaf: { tenant_id: string; organization_id: string },
  staffId: string,
): Promise<WorkloadAssignment[]> {
  const rows = await tx.tertiary_lecturer_assignments.findMany({
    where: { ...leaf, staff_id: staffId },
    select: {
      organization_id: true,
      offering_id: true,
      credit_hundredths: true,
      contact_hundredths: true,
      ended_at: true,
    },
  });
  return rows.map((r) => ({
    schoolId: r.organization_id,
    courseId: r.offering_id,
    creditHundredths: r.credit_hundredths,
    contactHundredths: r.contact_hundredths,
    endedAt: r.ended_at ? r.ended_at.toISOString() : undefined,
  }));
}

/** Teaching credit and weekly contact hours of the offering's course, in hundredths. */
export async function offeringLoad(
  tx: Prisma.TransactionClient,
  leaf: { tenant_id: string; organization_id: string },
  offeringId: string,
): Promise<{ courseId: string; load: OfferingLoad } | null> {
  const offering = await tx.course_offerings.findFirst({
    where: { id: offeringId, ...leaf },
    select: {
      id: true,
      courses: {
        select: {
          credit_hours: true,
          theory_hours: true,
          practical_hours: true,
        },
      },
    },
  });
  if (!offering) return null;
  const c = offering.courses;
  return {
    courseId: offering.id,
    load: {
      creditHundredths: c.credit_hours * 100,
      contactHundredths:
        ((c.theory_hours ?? 0) + (c.practical_hours ?? 0)) * 100,
    },
  };
}
