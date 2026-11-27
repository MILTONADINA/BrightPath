/**
 * Feature 83 FR-007 / US-83.5: grant-time validation and ledger plumbing for
 * scoped consent grants. A grant is refused unless the purpose and audience
 * are registered, the field set lies inside the registered purpose, the
 * notice version is the one in force, the claimed authority is verified and
 * the server-resolved age basis admits it. The pure policy consentValid() is
 * the final word, so creation and check apply the same rule.
 */
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrivacyActor } from '../privacy-rights/privacy-rights-scope.helper';
import { consentValid } from '../privacy-rights/consent-scope.helper';
import type { ConsentAgeBasisResolution } from './consent-age-basis';
import { consentGrantRefused } from './consent-authority.helper';
import type { NoticeInForce } from './consent-purpose-registry';
import type { ConsentGrantRow } from './consent-scope-check.helper';
import type { ConsentScopeGrantDto } from './dto/consent-scope.dto';

type Db = Prisma.TransactionClient;

/** Fields outside the registered purpose broaden the grant: refused. */
export function assertFieldsInPurpose(
  dto: ConsentScopeGrantDto,
  notice: NoticeInForce,
): void {
  if (!dto.fields.every((f) => notice.fields.includes(f))) {
    throw consentGrantRefused('CONSENT.FIELD.OUT_OF_SCOPE');
  }
}

/** Run the candidate grant through the same pure policy a check uses. */
export function assertCandidateValid(
  actor: PrivacyActor,
  dto: ConsentScopeGrantDto,
  notice: NoticeInForce,
  age: ConsentAgeBasisResolution,
  relationshipCurrent: boolean,
  now: Date,
): void {
  if (age.basis !== 'UNKNOWN' && !age.policyVersion) {
    // A basis with no approved matrix version is not a resolved basis.
    throw consentGrantRefused('CONSENT.AGE_BASIS.UNKNOWN');
  }
  const verdict = consentValid(
    {
      subjectRef: dto.subject_ref,
      grantorRef: actor.userId,
      authority: dto.authority,
      representativeRelationshipCurrent: relationshipCurrent,
      ageBasis: age.basis,
      purpose: dto.purpose,
      fields: dto.fields,
      audience: dto.audience,
      noticeVersion: dto.notice_version,
      grantedAt: now,
      withdrawnAt: null,
    },
    {
      purpose: dto.purpose,
      fields: dto.fields,
      audience: dto.audience,
      noticeVersion: notice.noticeVersion,
    },
    now,
  );
  if (!verdict.valid) throw consentGrantRefused(verdict.code);
}

/** Serialise grant and withdrawal for one subject, purpose and audience. */
export async function lockGrantKey(
  tx: Db,
  tenantId: string,
  subjectKind: string,
  subjectRef: string,
  purpose: string,
  audience: string,
): Promise<void> {
  const key = `consent-scope:${tenantId}:${subjectKind}:${subjectRef}:${purpose}:${audience}`;
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`,
  );
}

/** Same intent replayed with the same request returns the stored grant. */
export function sameGrantRequest(
  prior: ConsentGrantRow,
  actor: PrivacyActor,
  dto: ConsentScopeGrantDto,
): boolean {
  const fields = [...dto.fields].sort();
  const priorFields = [...prior.fields].sort();
  return (
    prior.grantor_ref === actor.userId &&
    prior.subject_kind === dto.subject_kind &&
    prior.subject_ref === dto.subject_ref &&
    prior.authority === dto.authority &&
    prior.purpose === dto.purpose &&
    prior.audience === dto.audience &&
    prior.notice_version === dto.notice_version &&
    fields.length === priorFields.length &&
    fields.every((f, i) => f === priorFields[i])
  );
}

export function staleGrantVersion(): DomainException {
  return new DomainException(
    ErrorCode.CONSENT_GRANT_VERSION_STALE,
    'The consent grant changed since it was read; reload and retry',
  );
}

export function grantAlreadyWithdrawn(): DomainException {
  return new DomainException(
    ErrorCode.CONSENT_GRANT_ALREADY_WITHDRAWN,
    'The consent grant is already withdrawn',
  );
}

/** Response projection: no grantor identity, no tenant id. */
export function grantView(row: ConsentGrantRow) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    subject_kind: row.subject_kind,
    subject_ref: row.subject_ref,
    authority: row.authority,
    age_basis: row.age_basis,
    purpose: row.purpose,
    fields: [...row.fields],
    audience: row.audience,
    notice_version: row.notice_version,
    granted_at: row.granted_at,
    withdrawn_at: row.withdrawn_at,
    superseded_by: row.superseded_by,
    version: row.version,
  };
}
