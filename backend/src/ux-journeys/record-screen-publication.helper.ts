/**
 * Feature 03 FR-019, feature 62 SR-010, feature 63 FR-021 (PROVISIONAL): a
 * person the acting school named as approver is answered the version-list
 * operation of that family's screen. Presentation only: every route asks the
 * nomination again. Holders of a drafting capability are answered that
 * capability by the named-grant publication.
 */
import {
  approverOperation,
  type ApproverFamily,
} from '../approver-grants/approver-families';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Approver family to the list operation of its screen (feature 41 FR-009f). A
 * family is listed only when that list route admits the nomination.
 */
export const RECORD_SCREEN_APPROVER_LISTS: Readonly<
  Partial<Record<ApproverFamily, string>>
> = Object.freeze({
  'student-achievement': 'learner.record.version.list',
  'student-certificate': 'learner.record.version.list',
  'sports-team-membership': 'learner.record.version.list',
  staff_department: 'staffing.department_membership.version.list',
  staff_subject_assignment: 'staffing.subject_assignment.version.list',
  developmental_milestone: 'institution.milestone_definition.version.list',
  'analytics.participation_definition':
    'analytics.participation_definition.version_list',
  'security.entry_procedures': 'security.entry_procedure.draft.read',
  'security.retention_policy': 'security.retention_policy.draft.read',
  'security.round_assignments': 'security.round.assignment.read',
  'institution.programme': 'university.programme.draft_list',
});

/**
 * Feature 33 AC-SCHOOL-MENU (PROVISIONAL): the stored drafting grant that the
 * list route admits publishes that list too. Every id is already in the table
 * above, so the generated holder vocabulary does not change.
 */
const HOLDER_LISTS: Readonly<Record<string, readonly string[]>> = Object.freeze(
  {
    'security.visitor.record': [
      'security.entry_procedure.draft.read',
      'security.retention_policy.draft.read',
    ],
    'security.incident.review': ['security.retention_policy.draft.read'],
    'security.round.record': ['security.retention_policy.draft.read'],
  },
);

const restricted = () => isReleaseRestrictedRuntime(process.env);

/** The list ids the capabilities held at the acting school open. */
export function recordScreensOfHolder(held: readonly string[]): string[] {
  return restricted() ? [] : held.flatMap((id) => HOLDER_LISTS[id] ?? []);
}

/** The ids this table can publish; none in a release-restricted runtime. */
export function recordScreenVocabulary(): string[] {
  return restricted()
    ? []
    : [...new Set(Object.values(RECORD_SCREEN_APPROVER_LISTS))];
}

/** The list ids of the families that named the person at the acting school. */
export async function recordScreensPublishedTo(
  prisma: PrismaService,
  tenantId: string,
  actingSchoolId: string | null,
  actorId: string,
): Promise<string[]> {
  if (!actingSchoolId || !tenantId || !actorId || restricted()) return [];
  const families = Object.keys(
    RECORD_SCREEN_APPROVER_LISTS,
  ) as ApproverFamily[];
  try {
    // Only finds which families to ask about; the reader below decides each.
    const rows = await prisma.access_grants.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: actingSchoolId,
        principal_id: actorId,
        scope_kind: 'SCHOOL',
        role: null,
        status: 'ACTIVE',
        operations: { hasSome: families.map(approverOperation) },
      },
      select: { operations: true },
      orderBy: { id: 'asc' },
      take: 100,
    });
    const held = new Set(rows.flatMap((row) => row.operations));
    const named = new NamedApproverService(prisma, {
      user: { tenant_id: tenantId },
    });
    const ids = new Set<string>();
    for (const family of families) {
      if (!held.has(approverOperation(family))) continue;
      if (await named.isNamedApprover(actingSchoolId, family, actorId))
        ids.add(RECORD_SCREEN_APPROVER_LISTS[family]!);
    }
    return [...ids];
  } catch {
    // Display only: a read that fails shows no entry.
    return [];
  }
}
