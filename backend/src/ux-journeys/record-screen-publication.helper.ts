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
import { liveSchoolRoleGrants } from '../auth/role-grants/role-grant.resolver';
import { linkedLearner } from '../billing/option-learner.guard';
import { LmsNominationAdmission } from '../lms/policy/drafts/lms-policy-bindings';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import type { PrismaService } from '../prisma/prisma.service';
import { POLICY_APPROVE } from '../learner-membership/progression-policy-contract';
import { requirePolicyGrant } from '../learner-membership/progression-policy-grants.helper';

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
  'progression.policy': 'progression.policy.versions.list',
  'lms.offline_quiz_proofs': 'lms.governed.offline_quiz_proofs.pending',
  'academic.subject_catalogue': 'academic.subject_catalogue.draft_list',
  'lms.external_resources': 'lms.policy.drafts.list',
  'lms.transfer_limits': 'lms.policy.drafts.list',
});

const restricted = () => isReleaseRestrictedRuntime(process.env);
const MINE = 'academic.options.mine';
/** FR-009.d: what a teacher's stored grant opens (the draft route asks again). */
const LMS_DRAFTING = 'lms.policy.drafts.create';

async function teachesHere(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  principalId: string,
): Promise<string[]> {
  const held = await liveSchoolRoleGrants(prisma, {
    tenantId,
    principalId,
    organizationId,
    roles: ['teacher'],
    now: new Date(),
  });
  // Only where somebody is named to approve what would be drafted.
  if (!held.length) return [];
  const approval = new LmsNominationAdmission(prisma);
  return (await approval.current(tenantId, organizationId))
    ? [LMS_DRAFTING]
    : [];
}

/** The ids this table can publish; none in a release-restricted runtime. */
export function recordScreenVocabulary(): string[] {
  return restricted()
    ? []
    : [
        MINE,
        LMS_DRAFTING,
        ...new Set(Object.values(RECORD_SCREEN_APPROVER_LISTS)),
      ];
}

/** Development/test only. The same live link as the own-record route. */
export async function ownOptionScreen(
  prisma: PrismaService,
  tenant: string,
  school: string | null,
  actor: string,
) {
  if (restricted() || !tenant || !school || !actor) return [];
  try {
    const learner = await prisma.students.findFirst({
      where: linkedLearner(tenant, school, actor),
      select: { id: true },
    });
    return learner ? [MINE] : [];
  } catch {
    return [];
  }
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
        operations: {
          hasSome: [...families.map(approverOperation), POLICY_APPROVE],
        },
      },
      select: { operations: true },
      orderBy: { id: 'asc' },
      take: 100,
    });
    const held = new Set(rows.flatMap((row) => row.operations));
    const named = new NamedApproverService(prisma, {
      user: { tenant_id: tenantId },
    });
    const ids = new Set<string>(
      await teachesHere(prisma, tenantId, actingSchoolId, actorId),
    );
    // FR-012(c): a candidate operation alone is insufficient. Check issuer,
    // original event and revocation with the same reader as the list route.
    if (held.has(POLICY_APPROVE)) {
      const valid = await prisma
        .$transaction((tx) =>
          requirePolicyGrant(
            tx,
            { tenantId, organizationId: actingSchoolId, actorId },
            POLICY_APPROVE,
          ),
        )
        .catch(() => null);
      if (valid) ids.add('progression.policy.versions.list');
    }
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
