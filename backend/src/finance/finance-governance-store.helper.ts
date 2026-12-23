import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { financeForbidden } from './finance-refusal';
import {
  governanceConflict,
  governanceUnavailable,
  type FinanceGovernanceActor,
  type FinanceGovernanceFamily,
  type GovernanceVersion,
  governanceUnavailable,
} from './finance-governance-contract.helper';

export type FinanceGovernanceDb = Pick<Prisma.TransactionClient, '$queryRaw'>;
const logger = new Logger('finance.governance.denied');

/** A current, institution-issued school grant of one of `operations`, read
 * from the existing access_grants store, never from role labels. The generic
 * issuer cannot issue these uncatalogued operations yet (A2/A6).
 * Family-specific issuer wiring is a handoff, not a new bootstrap authority.
 */
function currentGrantSql(grant: {
  tenantId: string;
  school: Prisma.Sql;
  userId: string;
  mfaVerified: boolean;
  operations: Prisma.Sql;
  now: Date;
}): Prisma.Sql {
  const { tenantId, school, userId, mfaVerified, operations, now } = grant;
  return Prisma.sql`FROM public.access_grants g
      JOIN public.organizations o
        ON o.id = g.organization_id AND o.tenant_id = g.tenant_id
      WHERE g.tenant_id = ${tenantId}::uuid
        AND g.organization_id = ${school}
        AND g.principal_id = ${userId}::uuid
        AND g.scope_kind = 'SCHOOL' AND g.role IS NULL
        AND g.status = 'ACTIVE' AND g.granted_by <> g.principal_id
        AND g.operations ${operations}
        AND cardinality(g.purposes) = 0
        AND cardinality(g.forbidden_purposes) = 0
        AND (g.mfa_condition = 'NONE' OR
          (g.mfa_condition = 'REQUIRED' AND ${mfaVerified}))
        AND g.effective_from <= ${now}
        AND (g.effective_to IS NULL OR g.effective_to > ${now})
        AND o.type = 'school' AND o.is_active AND o.archived_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations r
          WHERE r.tenant_id = ${tenantId}::uuid AND r.grant_id = g.id)
        AND EXISTS (
          SELECT 1 FROM public.access_grants issuer
          WHERE issuer.tenant_id = ${tenantId}::uuid
            AND issuer.organization_id = ${school}
            AND issuer.principal_id = g.granted_by
            AND issuer.scope_kind = 'SCHOOL'
            AND issuer.role = 'school_administrator'
            AND issuer.status = 'ACTIVE'
            AND issuer.effective_from <= ${now}
            AND (issuer.effective_to IS NULL OR issuer.effective_to > ${now})
            AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations ir
              WHERE ir.tenant_id = ${tenantId}::uuid
                AND ir.grant_id = issuer.id))`;
}

export async function requireGovernanceGrant(
  db: FinanceGovernanceDb,
  actor: FinanceGovernanceActor,
  family: FinanceGovernanceFamily,
  duty: 'draft' | 'publish',
  now: Date,
): Promise<void> {
  const operation = `finance.governance.${family.toLowerCase()}.${duty}`;
  const rows = actor.impersonated
    ? []
    : await db.$queryRaw<{ id: string }[]>(Prisma.sql`
      SELECT g.id ${currentGrantSql({
        tenantId: actor.tenantId,
        school: Prisma.sql`${actor.organizationId}::uuid`,
        userId: actor.userId,
        mfaVerified: actor.mfaVerified,
        operations: Prisma.sql`@> ARRAY[${operation}]::text[]`,
        now,
      })}
      ORDER BY g.id LIMIT 1`);
  if (!rows.length) {
    logger.warn(`denied family=${family} duty=${duty}`);
    throw financeForbidden('An institution-named grant is required.');
  }
}

/** Who is reading the draft list. */
export type FinanceGovernanceReader = Pick<
  FinanceGovernanceActor,
  'userId' | 'mfaVerified' | 'impersonated'
>;

/**
 * Restricts drafts (aliased `d`) to the schools and families the reader may
 * draft or publish under a current grant (FR-035). No grant, no rows.
 */
export function readableDraftSql(
  tenantId: string,
  reader: FinanceGovernanceReader,
  now: Date,
): Prisma.Sql {
  if (reader.impersonated) return Prisma.sql`AND FALSE`;
  const family = Prisma.sql`'finance.governance.' || lower(d.family)`;
  return Prisma.sql`AND EXISTS (SELECT 1 ${currentGrantSql({
    tenantId,
    school: Prisma.sql`d.organization_id`,
    userId: reader.userId,
    mfaVerified: reader.mfaVerified,
    operations: Prisma.sql`&& ARRAY[${family} || '.draft', ${family} || '.publish']`,
    now,
  })})`;
}

/** Serialize version numbering, replay and authorization with the school row. */
export async function lockGovernanceSchool(
  db: FinanceGovernanceDb,
  actor: FinanceGovernanceActor,
): Promise<void> {
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT id FROM public.organizations
    WHERE tenant_id = ${actor.tenantId}::uuid
      AND id = ${actor.organizationId}::uuid
      AND type = 'school' AND is_active AND archived_at IS NULL FOR UPDATE`;
  if (!rows.length) governanceUnavailable();
}

export async function latestGovernanceVersion(
  db: FinanceGovernanceDb,
  actor: Pick<FinanceGovernanceActor, 'tenantId' | 'organizationId'>,
  family: FinanceGovernanceFamily,
  subject: string,
  at?: Date,
): Promise<GovernanceVersion | null> {
  const rows = await db.$queryRaw<GovernanceVersion[]>(Prisma.sql`
    SELECT * FROM public.finance_governance_versions
    WHERE tenant_id = ${actor.tenantId}::uuid
      AND organization_id = ${actor.organizationId}::uuid
      AND family = ${family} AND subject_ref = ${subject}
      ${at ? Prisma.sql`AND effective_from <= ${at}` : Prisma.empty}
    ORDER BY version DESC LIMIT 1`);
  return rows[0] ?? null;
}

/** Legacy rows are deliberately not mapped or reinterpreted. New rows carry
 * this reference; retirement/supersession is an append-only fact, not UPDATE.
 */
export async function governedPublicationCurrent(
  db: FinanceGovernanceDb,
  tenantId: string,
  organizationId: string,
  versionId: string,
  now: Date,
): Promise<boolean> {
  const rows = await db.$queryRaw<GovernanceVersion[]>`
    SELECT * FROM public.finance_governance_versions
    WHERE tenant_id = ${tenantId}::uuid
      AND organization_id = ${organizationId}::uuid AND id = ${versionId}::uuid`;
  const original = rows[0];
  if (!original) return false;
  const current = await latestGovernanceVersion(
    db,
    { tenantId, organizationId },
    original.family,
    original.subject_ref,
    now,
  );
  return !!(
    current?.id === versionId &&
    current.event_kind === 'PUBLISH' &&
    current.effective_to > now &&
    current.content.evidence_state !== 'UNKNOWN'
  );
}

/**
 * New money for a governed fund (an allocation or a raising correction). The
 * school's record is share-locked first: a publication or retirement locks it
 * FOR UPDATE, so neither can commit between this check and the money's commit.
 */
export async function assertGovernedFundAdmits(
  tx: Prisma.TransactionClient,
  actor: { tenantId: string; organizationId: string },
  versionId: string,
  now: Date,
): Promise<void> {
  await tx.$queryRaw`SELECT id FROM public.organizations
    WHERE tenant_id = ${actor.tenantId}::uuid AND id = ${actor.organizationId}::uuid
    FOR SHARE`;
  if (
    !(await governedPublicationCurrent(
      tx,
      actor.tenantId,
      actor.organizationId,
      versionId,
      now,
    ))
  )
    governanceUnavailable();
}

/**
 * A fund is published once (FR-035). Publishing the same subject again while it
 * is not retired by the new effective time would open a second fund beside the
 * one that holds the money, and so would a second subject with the content of a
 * live fund. Both are refused; the caller holds the school's record lock.
 */
export async function assertFundNotLive(
  tx: Prisma.TransactionClient,
  actor: { tenantId: string; organizationId: string },
  draft: { subject_ref: string; content: Prisma.JsonValue },
  previous: { event_kind: string; effective_from: Date } | null,
  from: Date,
): Promise<void> {
  if (
    previous &&
    !(previous.event_kind === 'RETIRE' && previous.effective_from <= from)
  )
    governanceConflict();
  const twins = await tx.$queryRaw<{ id: string }[]>`
    SELECT p.id FROM public.finance_governance_versions p
    WHERE p.tenant_id = ${actor.tenantId}::uuid
      AND p.organization_id = ${actor.organizationId}::uuid
      AND p.family = 'FUND' AND p.subject_ref <> ${draft.subject_ref}
      AND p.event_kind = 'PUBLISH'
      AND p.content = ${JSON.stringify(draft.content)}::jsonb
      AND p.effective_to > ${from}
      AND NOT EXISTS (SELECT 1 FROM public.finance_governance_versions n
        WHERE n.tenant_id = p.tenant_id AND n.organization_id = p.organization_id
          AND n.family = p.family AND n.subject_ref = p.subject_ref
          AND n.version > p.version AND n.effective_from <= ${from})
    LIMIT 1`;
  if (twins.length) governanceConflict();
}
