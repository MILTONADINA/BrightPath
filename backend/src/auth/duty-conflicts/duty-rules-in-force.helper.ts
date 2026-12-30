import { type Prisma } from '@prisma/client';
import { requireAppliedSchema } from '../../common/pending-schema.helper';
import { type DutyPair } from './duty-rules.types';

export const DUTY_RULES_MIGRATION =
  '20261222234500_access_duty_rule_versions.sql';

/**
 * The published rules in force for a tenant and school at the database
 * transaction time (feature 82 FR-017): the newest platform version whose
 * effective instant has passed, plus the newest such version of that school.
 * A school version is only ever added to the platform one, so it cannot weaken
 * it. A query error or an unreadable version throws: a rule is never dropped.
 * Before the migration applies the caller is refused as unavailable.
 */
export function readDutyRulesInForce(
  client: Pick<Prisma.TransactionClient, '$queryRaw'>,
  tenantId: string,
  organizationId: string | null,
): Promise<DutyPair[]> {
  return requireAppliedSchema('Duty-conflict rules', DUTY_RULES_MIGRATION, () =>
    readPublished(client, tenantId, organizationId),
  );
}

async function readPublished(
  client: Pick<Prisma.TransactionClient, '$queryRaw'>,
  tenantId: string,
  organizationId: string | null,
): Promise<DutyPair[]> {
  const platform = await client.$queryRaw<{ pairs: unknown }[]>`
    SELECT d.pairs
      FROM public.access_duty_platform_rule_publications p
      JOIN public.access_duty_platform_rule_drafts d ON d.id = p.draft_id
     WHERE p.effective_from <= transaction_timestamp()
     ORDER BY p.version_no DESC
     LIMIT 1`;
  const school = organizationId
    ? await client.$queryRaw<{ pairs: unknown }[]>`
        SELECT d.pairs
          FROM public.access_duty_school_rule_publications p
          JOIN public.access_duty_school_rule_drafts d
            ON d.id = p.draft_id
           AND d.tenant_id = p.tenant_id
           AND d.organization_id = p.organization_id
         WHERE p.tenant_id = ${tenantId}::uuid
           AND p.organization_id = ${organizationId}::uuid
           AND p.effective_from <= transaction_timestamp()
         ORDER BY p.version_no DESC
         LIMIT 1`
    : [];
  return [...platform, ...school].flatMap((row) => pairsOf(row.pairs));
}

function pairsOf(value: unknown): DutyPair[] {
  if (!Array.isArray(value) || !value.every(isPair)) {
    throw new Error('duty rule version is unreadable');
  }
  return value.map(({ operation_a, operation_b }) => ({
    operation_a,
    operation_b,
  }));
}

function isPair(value: unknown): value is DutyPair {
  const pair = value as Partial<DutyPair> | null;
  return (
    typeof pair?.operation_a === 'string' &&
    typeof pair.operation_b === 'string'
  );
}
