import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { loadResearchProjectInScope } from './university-research-project-scope.helper';
import {
  ETHICS_SUBJECT_CLASSES,
  type CollectionVerdict,
  type EthicsSafetyApproval,
  type EthicsSubjectClass,
} from './research-ethics-progress.helper';
import { intentDigest } from './university-research-reminders-db.helper';

/**
 * The research project for an ethics write, loaded inside tenant and school scope
 * and checked against the caller's school authority (outside it: 404).
 */
export async function loadProjectInWriteScope(
  prisma: PrismaService,
  context: Pick<
    UniversityAuthorizationContext,
    'tenantId' | 'organizationScope'
  >,
  projectId: string,
) {
  const project = await loadResearchProjectInScope(
    prisma,
    context.tenantId,
    context.organizationScope,
    projectId,
  );
  assertScopeCoversOrganization(
    context.organizationScope,
    project.organizationId,
    'that project school',
  );
  return project;
}

/** A stored ethics approval row, as read inside tenant and school scope. */
export interface EthicsApprovalRow {
  readonly id: string;
  readonly project_id: string;
  readonly scope: readonly string[];
  readonly site_ids: readonly string[];
  readonly valid_from: Date;
  readonly valid_to: Date | null;
  readonly state: string;
  readonly state_changed_at: Date | null;
}

/**
 * Maps a stored row onto the pure gate's shape. Any scope value outside the
 * closed vocabulary is dropped (fail closed): it can never cover a request.
 */
export function toEthicsApproval(row: EthicsApprovalRow): EthicsSafetyApproval {
  return {
    approvalId: row.id,
    projectId: row.project_id,
    scope: row.scope.filter((subject): subject is EthicsSubjectClass =>
      (ETHICS_SUBJECT_CLASSES as readonly string[]).includes(subject),
    ),
    siteIds: [...row.site_ids],
    validFrom: row.valid_from.getTime(),
    validTo: row.valid_to?.getTime() ?? null,
    state: toEthicsState(row.state),
    stateChangedAt: row.state_changed_at?.getTime() ?? null,
  };
}

/** Closed mapping; any unknown stored state is treated as revoked (fail closed). */
function toEthicsState(state: string): EthicsSafetyApproval['state'] {
  if (state === 'active' || state === 'suspended') return state;
  return 'revoked';
}

export function approvalView(row: EthicsApprovalRow) {
  return {
    id: row.id,
    project_id: row.project_id,
    scope: [...row.scope],
    site_ids: [...row.site_ids],
    valid_from: row.valid_from.toISOString(),
    valid_to: row.valid_to?.toISOString() ?? null,
    state: row.state,
    state_changed_at: row.state_changed_at?.toISOString() ?? null,
  };
}

export function approvalDigest(
  projectId: string,
  scope: readonly string[],
  siteIds: readonly string[],
  validFrom: string,
  validTo: string | null,
): string {
  return intentDigest([
    projectId,
    [...scope].sort(),
    [...siteIds].sort(),
    validFrom,
    validTo,
  ]);
}

export function transitionDigest(action: string, approvalId: string): string {
  return intentDigest([action, approvalId]);
}

export function revokeDigest(approvalId: string): string {
  return transitionDigest('revoke', approvalId);
}

export function collectionDigest(
  projectId: string,
  subjects: readonly string[],
  siteIds: readonly string[],
): string {
  return intentDigest([projectId, [...subjects].sort(), [...siteIds].sort()]);
}

/** Maps a refused gate verdict to its stable domain error (FR-007, US-77.4). */
export function ethicsDenial(
  verdict: Extract<CollectionVerdict, { allowed: false }>,
): DomainException {
  if (verdict.code === 'ETHICS_SCOPE_REVOKED') {
    return new DomainException(
      ErrorCode.RESEARCH_ETHICS_SCOPE_REVOKED,
      'Ethics approval for this collection was revoked or suspended; collection is refused',
      { pendingDecision: 'ethics approval', reviewRequired: true },
    );
  }
  return new DomainException(
    ErrorCode.RESEARCH_AUTHORITY_MISSING,
    'No ethics approval covers this collection',
    { pendingDecision: 'ethics approval' },
  );
}

/**
 * The request's subject classes, or null when any value is outside the closed
 * vocabulary. A request is never narrowed by dropping an unknown value: the
 * caller refuses instead.
 */
export function requestSubjectClasses(
  values: readonly string[],
): EthicsSubjectClass[] | null {
  const known = values.filter((value): value is EthicsSubjectClass =>
    (ETHICS_SUBJECT_CLASSES as readonly string[]).includes(value),
  );
  return known.length === values.length ? known : null;
}
