import type { Prisma } from '@prisma/client';
import { offeringRegistrations } from '../course-enrolments/offering-registrations';
import { readCompleteSet } from '../common/complete-read.helper';
import { PrismaService } from '../prisma/prisma.service';

const REGISTRATION_STATUSES = ['enrolled', 'active'];

/**
 * The learner's exact current registrations (offering/section ids) and when each
 * last changed: section registrations as stored, plus the offerings of the course
 * enrolments in force (FR-020). An offering row is not a version signal, so it
 * contributes no change time.
 */
export async function learnerRegistrations(
  prisma: PrismaService,
  tenantId: string,
  org: string,
  studentId: string,
) {
  const rows = await prisma.course_enrollments.findMany({
    where: {
      tenant_id: tenantId,
      student_id: studentId,
      status: { in: REGISTRATION_STATUSES },
    },
    select: {
      section_id: true,
      course_sections: { select: { updated_at: true } },
    },
    take: 100,
  });
  const offerings = await offeringRegistrations(
    prisma,
    tenantId,
    org,
    studentId,
  );
  return {
    ids: [...rows.map((r) => r.section_id), ...offerings],
    offerings,
    updatedAt: rows
      .map((r) => r.course_sections.updated_at)
      .filter((d): d is Date => d !== null),
  };
}

/**
 * FR-022: which slots a personal timetable shows. A slot must name a registered
 * id; a registered offering is shown only in the class sections it is mapped to,
 * and one with no mapping in force shows none of its slots.
 */
export async function registeredSlotsWhere(
  prisma: PrismaService,
  tenantId: string,
  org: string,
  owned: { ids: string[]; offerings: string[] },
): Promise<{
  where: Prisma.timetable_version_slotsWhereInput;
  unmapped: boolean;
}> {
  const mappings =
    owned.offerings.length === 0
      ? []
      : await readCompleteSet(
          'the class sections of the registered offerings',
          (take, cursorId) =>
            prisma.tertiary_offering_section_mappings.findMany({
              where: {
                tenant_id: tenantId,
                organization_id: org,
                offering_id: { in: owned.offerings },
                ended_at: null,
                confirmed_at: { not: null },
              },
              orderBy: { id: 'asc' },
              select: { id: true, offering_id: true, class_section_id: true },
              take,
              ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
            }),
          { pageSize: 500, ceiling: 20_000 },
        );
  const sections = new Map<string, string[]>();
  for (const row of mappings) {
    sections.set(row.offering_id, [
      ...(sections.get(row.offering_id) ?? []),
      row.class_section_id,
    ]);
  }
  const offered = new Set(owned.offerings);
  // Section registrations are not offerings and need no mapping.
  const sectionRegistrations = {
    offering_version_id: { in: owned.ids.filter((v) => !offered.has(v)) },
  };
  return {
    unmapped: owned.offerings.some((id) => !sections.has(id)),
    where:
      sections.size === 0
        ? sectionRegistrations
        : {
            OR: [
              sectionRegistrations,
              ...[...sections].map(([offering, ids]) => ({
                offering_version_id: offering,
                class_section_id: { in: ids },
              })),
            ],
          },
  };
}

/** The learner's current cohort (class section) within the school. */
export async function learnerCohorts(
  prisma: PrismaService,
  tenantId: string,
  org: string,
  studentId: string,
) {
  const enrolment = await prisma.student_enrollments.findFirst({
    where: {
      tenant_id: tenantId,
      student_id: studentId,
      deleted_at: null,
      status: { in: REGISTRATION_STATUSES },
      class_sections: {
        OR: [
          { classes: { organization_id: org } },
          { programs: { organization_id: org } },
        ],
      },
    },
    select: { class_section_id: true },
    orderBy: { enrollment_date: 'desc' },
  });
  return {
    offerings: [] as string[],
    ids: enrolment ? [enrolment.class_section_id] : [],
    updatedAt: [] as Date[],
  };
}

/**
 * Reviewable version conflicts (FR-002): the published timetable stays and these say
 * why it may no longer match the current policy or a registered section.
 */
export function projectionConflicts(
  version: { published_at: Date | null; policy_versions: unknown },
  policy: { id: string; allocation_model: string },
  sectionsUpdatedAt: readonly Date[],
): Record<string, unknown>[] {
  const snapshot = version.policy_versions as {
    policy_version_id?: string;
    allocation_model?: string;
  } | null;
  const out: Record<string, unknown>[] = [];
  if (snapshot?.policy_version_id !== policy.id) {
    out.push({
      kind:
        snapshot?.allocation_model !== policy.allocation_model
          ? 'allocation_policy'
          : 'policy_version',
      published_policy_version_id: snapshot?.policy_version_id ?? null,
      current_policy_version_id: policy.id,
    });
  }
  const publishedAt = version.published_at?.getTime() ?? 0;
  if (sectionsUpdatedAt.some((d) => d.getTime() > publishedAt)) {
    out.push({ kind: 'section_version' });
  }
  return out;
}

interface ClashSlot {
  slot_no: number;
  local_day: number;
  local_start: string;
  local_end: string;
  local_date_from: string;
  local_date_to: string;
}

/**
 * Flag learner slots that overlap in school-local time. A clash is never silently
 * dropped: both slots stay, marked, unless a recorded exception covers the pair.
 */
export function flagClashes<T extends ClashSlot>(
  slots: readonly T[],
  excepted: ReadonlySet<string>,
): (T & { clash: boolean; clash_excepted: boolean })[] {
  const overlaps = (a: ClashSlot, b: ClashSlot) =>
    a.slot_no !== b.slot_no &&
    a.local_day === b.local_day &&
    a.local_start < b.local_end &&
    b.local_start < a.local_end &&
    a.local_date_from <= b.local_date_to &&
    b.local_date_from <= a.local_date_to;
  const key = (a: ClashSlot, b: ClashSlot) =>
    `${Math.min(a.slot_no, b.slot_no)}-${Math.max(a.slot_no, b.slot_no)}`;
  return slots.map((slot) => {
    const others = slots.filter((o) => overlaps(slot, o));
    return {
      ...slot,
      clash: others.length > 0,
      clash_excepted:
        others.length > 0 && others.every((o) => excepted.has(key(slot, o))),
    };
  });
}

/** Pairs of slots (`a-b`) a still-valid recorded exception covers for the published version's draft. */
export async function exceptedPairs(
  prisma: PrismaService,
  tenantId: string,
  org: string,
  sourceDraftId: string | null,
): Promise<Set<string>> {
  if (!sourceDraftId) return new Set();
  const rows = await prisma.timetable_clash_exceptions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: org,
      version_id: sourceDraftId,
      expires_at: { gt: new Date() },
    },
    select: { slot_no_a: true, slot_no_b: true },
    take: 100,
  });
  return new Set(rows.map((r) => `${r.slot_no_a}-${r.slot_no_b}`));
}
