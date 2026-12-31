import { Prisma } from '@prisma/client';
import type { AcademicActor } from './academic-publication-actor.helper';
import { versionScope } from './grade-version-store.helper';

export interface AssessmentNames {
  assessment_name: string | null;
  subject_name: string | null;
}

/**
 * Display names of the listed assessments: a defined assessment (its
 * component key) or an older assessment record, inside the actor's tenant and
 * school. Names are display only; no authority is read from them.
 */
export async function loadAssessmentNames(
  db: Prisma.TransactionClient,
  actor: AcademicActor,
  assessmentIds: string[],
): Promise<Map<string, AssessmentNames>> {
  if (assessmentIds.length === 0) return new Map();
  const where = { ...versionScope(actor), id: { in: assessmentIds } };
  const defined = await db.assessment_definitions.findMany({
    where,
    select: { id: true, component_key: true, subject_id: true },
    take: assessmentIds.length,
  });
  const records = await db.assessments.findMany({
    where,
    select: { id: true, name: true, subject_id: true },
    take: assessmentIds.length,
  });
  const found = [
    // A definition wins over a record of the same id, as the publish path does.
    ...records.map((r) => ({ id: r.id, name: r.name, subject: r.subject_id })),
    ...defined.map((d) => ({
      id: d.id,
      name: d.component_key,
      subject: d.subject_id,
    })),
  ];
  const subjectIds = found.flatMap((f) => (f.subject ? [f.subject] : []));
  const subjects = await db.subjects.findMany({
    where: { tenant_id: actor.tenantId, id: { in: subjectIds } },
    select: { id: true, name: true },
    take: assessmentIds.length * 2,
  });
  const subjectName = new Map(subjects.map((s) => [s.id, s.name]));
  return new Map(
    found.map((f) => [
      f.id,
      {
        assessment_name: f.name,
        subject_name: (f.subject && subjectName.get(f.subject)) || null,
      },
    ]),
  );
}

/**
 * Display names of the listed learners, inside the actor's tenant and school:
 * the profile name, else the student record's name, else the admission number.
 * A learner outside them has none.
 */
export async function loadLearnerNames(
  db: Prisma.TransactionClient,
  actor: AcademicActor,
  learnerIds: string[],
): Promise<Map<string, string>> {
  if (learnerIds.length === 0) return new Map();
  const students = await db.students.findMany({
    where: {
      ...versionScope(actor),
      deleted_at: null,
      id: { in: learnerIds },
    },
    select: {
      id: true,
      admission_number: true,
      first_name: true,
      last_name: true,
      profiles: { select: { full_name: true } },
    },
    take: learnerIds.length,
  });
  return new Map(
    students.flatMap((s) => {
      const name =
        s.profiles?.full_name?.trim() ||
        [s.first_name, s.last_name].filter(Boolean).join(' ').trim() ||
        s.admission_number;
      return name ? [[s.id, name] as const] : [];
    }),
  );
}

/**
 * Name of the section or class one assessment was set for. One query, through
 * the class, so it carries the tenant and the school. A section that hangs off
 * no class of this school has no name here.
 */
export async function loadClassName(
  db: Prisma.TransactionClient,
  actor: AcademicActor,
  classReferenceId: string,
): Promise<string | null> {
  const found = await db.classes.findFirst({
    where: {
      ...versionScope(actor),
      OR: [
        { id: classReferenceId },
        { class_sections: { some: { id: classReferenceId } } },
      ],
    },
    select: {
      name: true,
      class_sections: {
        where: { id: classReferenceId, tenant_id: actor.tenantId },
        select: { name: true },
        take: 1,
      },
    },
  });
  return found?.class_sections?.[0]?.name ?? found?.name ?? null;
}
