/**
 * Feature 83 FR-007 / US-83.5 (BP-BLUEPRINT-0434-CONSENT-001): load a scoped
 * consent grant from the ledger with explicit tenant AND school predicates
 * (service_role bypasses RLS) and evaluate it with the pure policy
 * consentValid(). The representative relationship is re-read at every check,
 * so a lapsed guardian link invalidates the grant without a write.
 */
import { Prisma } from '@prisma/client';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import type { PrivacyActor } from '../privacy-rights/privacy-rights-scope.helper';
import {
  AgeBasis,
  ConsentAuthority,
  ConsentRequirement,
  ConsentVerdict,
  ScopedConsentGrant,
  consentValid,
} from '../privacy-rights/consent-scope.helper';
import type { ConsentSubjectKind } from './consent-age-basis';
import { representativeRelationshipCurrent } from './consent-authority.helper';

type Db = Prisma.TransactionClient;

export const CONSENT_GRANT_SELECT = {
  id: true,
  tenant_id: true,
  organization_id: true,
  subject_kind: true,
  subject_ref: true,
  grantor_ref: true,
  authority: true,
  age_basis: true,
  purpose: true,
  fields: true,
  audience: true,
  notice_version: true,
  granted_at: true,
  withdrawn_at: true,
  superseded_by: true,
  version: true,
} as const;

export type ConsentGrantRow = Prisma.consent_scope_grantsGetPayload<{
  select: typeof CONSENT_GRANT_SELECT;
}>;

export interface ConsentSubject {
  readonly kind: ConsentSubjectKind;
  readonly ref: string;
}

/** Tenant plus school predicate for an interactive caller. */
export function grantScopeWhere(
  actor: PrivacyActor,
): Prisma.consent_scope_grantsWhereInput {
  return {
    tenant_id: actor.tenantId,
    ...(requiredOrganizationRecordScopeWhere(
      actor.scope,
    ) as Prisma.consent_scope_grantsWhereInput),
  };
}

/**
 * The latest grant (active or withdrawn) for one subject, purpose and
 * audience inside the given tenant and school predicate. Returning the latest
 * row, not only an active one, lets a withdrawal surface as WITHDRAWN.
 */
export function loadLatestGrant(
  db: Db,
  where: Prisma.consent_scope_grantsWhereInput,
  subject: ConsentSubject,
  purpose: string,
  audience: string,
): Promise<ConsentGrantRow | null> {
  return db.consent_scope_grants.findFirst({
    where: {
      ...where,
      subject_kind: subject.kind,
      subject_ref: subject.ref,
      purpose,
      audience,
    },
    orderBy: [{ granted_at: 'desc' }, { id: 'desc' }],
    select: CONSENT_GRANT_SELECT,
  });
}

/** Map a ledger row to the pure policy input, re-reading the relationship. */
export async function toScopedGrant(
  db: Db,
  row: ConsentGrantRow,
): Promise<ScopedConsentGrant> {
  const authority = row.authority as ConsentAuthority;
  const relationshipCurrent =
    authority === 'REPRESENTATIVE' && row.subject_kind === 'STUDENT'
      ? await representativeRelationshipCurrent(
          db,
          row.tenant_id,
          row.grantor_ref,
          row.subject_ref,
        )
      : false;
  return {
    subjectRef: row.subject_ref,
    grantorRef: row.grantor_ref,
    authority,
    representativeRelationshipCurrent: relationshipCurrent,
    ageBasis: row.age_basis as AgeBasis,
    purpose: row.purpose,
    fields: [...row.fields],
    audience: row.audience,
    noticeVersion: row.notice_version,
    grantedAt: row.granted_at,
    withdrawnAt: row.withdrawn_at,
  };
}

/** FR-007: does a valid, specific, versioned, authorised grant exist? */
export async function checkScopedConsent(
  db: Db,
  where: Prisma.consent_scope_grantsWhereInput,
  subject: ConsentSubject,
  requirement: ConsentRequirement,
  now: Date,
): Promise<ConsentVerdict> {
  const row = await loadLatestGrant(
    db,
    where,
    subject,
    requirement.purpose,
    requirement.audience,
  );
  const grant = row ? await toScopedGrant(db, row) : null;
  return consentValid(grant, requirement, now);
}
