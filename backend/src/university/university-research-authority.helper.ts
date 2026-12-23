import type { PrismaService } from '../prisma/prisma.service';
import type { ResearchProjectInScope } from './university-research-project-scope.helper';
import {
  RESEARCH_ACTION_REQUIREMENTS,
  RESEARCH_FAMILY_CANDIDATES,
  evaluateResearchAction,
  isResearchFamilyActive,
  type ResearchAction,
  type ResearchAuthorityGrant,
} from './research-authority.helper';

type AuthorityDb = Pick<
  PrismaService,
  | 'research_proposal_versions'
  | 'research_ethics_approvals'
  | 'supervisor_assignments'
  | 'examiner_appointments'
  | 'research_results'
  | 'research_family_activations'
>;

const PAGE = 100;

/** Closed mapping; any unknown stored state is treated as revoked (fail closed). */
function grantState(state: string): ResearchAuthorityGrant['state'] {
  if (state === 'active' || state === 'suspended') return state;
  return 'revoked';
}

/**
 * FR-001 / FR-002 - the separate authority grants a project holds, read from the
 * records that ARE the decisions, inside tenant, school and project predicates.
 * Each authority kind has its own source; one kind is never derived from another:
 *   proposal     an approved proposal-version transition
 *   ethics       an ethics approval row (its own suspend/revoke state)
 *   supervision  an effective-dated supervisor assignment
 *   examination  an examiner appointment
 *   award        a result whose award projection consumed the research result
 * safety, ip_disclosure, competency and employer_attestation have no source table
 * yet, so no grant exists and the dependent actions stay denied (fail closed).
 */
export async function loadResearchAuthorityGrants(
  db: AuthorityDb,
  project: ResearchProjectInScope,
): Promise<ResearchAuthorityGrant[]> {
  const scope = {
    tenant_id: project.tenantId,
    organization_id: project.organizationId,
    project_id: project.id,
  };
  const [proposals, ethics, assignments, appointments, results] =
    await Promise.all([
      db.research_proposal_versions.findMany({
        where: { ...scope, transition: 'approved' },
        select: { version: true, recorded_at: true },
        take: PAGE,
      }),
      db.research_ethics_approvals.findMany({
        where: scope,
        select: { state: true, valid_from: true, valid_to: true },
        take: PAGE,
      }),
      db.supervisor_assignments.findMany({
        where: scope,
        select: {
          valid_from: true,
          valid_to: true,
          proposal_version: true,
        },
        take: PAGE,
      }),
      db.examiner_appointments.findMany({
        where: scope,
        select: { created_at: true },
        take: PAGE,
      }),
      db.research_results.findMany({
        where: {
          ...scope,
          award_projection: 'consumed_and_prerequisites_complete',
        },
        select: { created_at: true },
        take: PAGE,
      }),
    ]);
  const grant = (
    kind: ResearchAuthorityGrant['kind'],
    from: Date,
    to: Date | null,
    state: ResearchAuthorityGrant['state'],
    proposalVersion: number | null,
  ): ResearchAuthorityGrant => ({
    kind,
    projectId: project.id,
    state,
    validFrom: from.getTime(),
    validTo: to === null ? null : to.getTime(),
    proposalVersion,
  });
  return [
    ...proposals.map((row) =>
      grant('proposal', row.recorded_at, null, 'active', row.version),
    ),
    ...ethics.map((row) =>
      grant(
        'ethics',
        row.valid_from,
        row.valid_to,
        grantState(row.state),
        null,
      ),
    ),
    ...assignments.map((row) =>
      grant(
        'supervision',
        row.valid_from,
        row.valid_to,
        'active',
        row.proposal_version,
      ),
    ),
    ...appointments.map((row) =>
      grant('examination', row.created_at, null, 'active', null),
    ),
    ...results.map((row) =>
      grant('award', row.created_at, null, 'active', null),
    ),
  ];
}

/**
 * Families activated for the school by an explicit profile row, not revoked:
 * no appended revocation (FR-027), and no earlier `revoked_at` on the row.
 */
export async function loadActivatedFamilies(
  db: Pick<PrismaService, 'research_family_activations'>,
  project: ResearchProjectInScope,
  now: Date,
): Promise<string[]> {
  const rows = await db.research_family_activations.findMany({
    where: {
      tenant_id: project.tenantId,
      organization_id: project.organizationId,
      activated_at: { lte: now },
      OR: [{ revoked_at: null }, { revoked_at: { gt: now } }],
      research_family_activation_revocations: { is: null },
    },
    select: { family: true },
    take: PAGE,
  });
  return rows.map((row) => row.family);
}

/** The pending-authority view: every action's verdict, the missing decision named. */
export function authorityStatusView(
  project: ResearchProjectInScope,
  grants: readonly ResearchAuthorityGrant[],
  activated: readonly string[],
  now: Date,
  only: ResearchAction | undefined,
) {
  const actions = (
    Object.keys(RESEARCH_ACTION_REQUIREMENTS) as ResearchAction[]
  ).filter((action) => only === undefined || action === only);
  return {
    project_id: project.id,
    proposal_version: project.proposalVersion,
    actions: actions.map((action) => {
      const verdict = evaluateResearchAction(
        action,
        project.id,
        grants,
        now.getTime(),
      );
      return verdict.allowed
        ? { action, allowed: true, missing: [], pending_decision: null }
        : {
            action,
            allowed: false,
            missing: [...verdict.missing],
            pending_decision: verdict.pendingDecision,
          };
    }),
    families: (
      Object.keys(RESEARCH_FAMILY_CANDIDATES) as Array<
        keyof typeof RESEARCH_FAMILY_CANDIDATES
      >
    ).map((family) => ({
      family,
      status: RESEARCH_FAMILY_CANDIDATES[family],
      active: isResearchFamilyActive(family, activated),
    })),
  };
}
