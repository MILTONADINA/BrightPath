import type { Prisma, tertiary_policy_facts } from '@prisma/client';
import {
  invalidPolicy,
  POLICY_FAMILIES,
  policyValues,
} from './policy-contract';
import { storedValues } from './policy-columns.helper';

/** Inserts exact-version projections only, after the immutable draft's review. */
export async function projectPublishedPolicy(
  tx: Prisma.TransactionClient,
  row: tertiary_policy_facts,
): Promise<void> {
  const school = {
    tenant_id: row.tenant_id,
    organization_id: row.organization_id,
    version: row.revision,
  };
  const effective = { ...school, effective_from: row.effective_from };
  const programme = { ...effective, programme_key: row.programme_key };
  const family = POLICY_FAMILIES.find((value) => value === row.family);
  if (!family) return invalidPolicy();
  const values = storedValues(family, row);
  switch (row.family) {
    case 'workload':
      await tx.tertiary_workload_rule_versions.create({
        data: { ...effective, ...policyValues('workload', values) },
      });
      break;
    case 'section':
      await tx.tertiary_section_policies.create({
        data: { ...programme, ...policyValues('section', values) },
      });
      break;
    case 'browse':
      await tx.tertiary_browse_policies.create({
        data: { ...programme, ...policyValues('browse', values) },
      });
      break;
    case 'waitlist':
      await tx.tertiary_waitlist_policies.create({
        data: { ...programme, ...policyValues('waitlist', values) },
      });
      break;
    case 'registration':
      await tx.tertiary_registration_policies.create({
        data: { ...effective, ...policyValues('registration', values) },
      });
      break;
    case 'late_transition':
      await tx.tertiary_late_transition_policies.create({
        data: {
          ...school,
          ...policyValues('late_transition', values),
          status: 'published',
          published_at: row.created_at,
        },
      });
      break;
    default:
      invalidPolicy();
  }
}
/** Preserve legacy versions without importing, changing or governing their rows.
 * A subsequent publication starts above the highest existing version.
 */
export async function projectionVersion(
  tx: Prisma.TransactionClient,
  scope: {
    tenant_id: string;
    organization_id: string;
    family: string;
    programme_key: string;
  },
): Promise<number> {
  const leaf = {
    tenant_id: scope.tenant_id,
    organization_id: scope.organization_id,
  };
  const programme = { ...leaf, programme_key: scope.programme_key };
  const orderBy = { version: 'desc' } as const;
  const select = { version: true } as const;
  switch (scope.family) {
    case 'workload':
      return (
        (
          await tx.tertiary_workload_rule_versions.findFirst({
            where: leaf,
            orderBy,
            select,
          })
        )?.version ?? 0
      );
    case 'section':
      return (
        (
          await tx.tertiary_section_policies.findFirst({
            where: programme,
            orderBy,
            select,
          })
        )?.version ?? 0
      );
    case 'browse':
      return (
        (
          await tx.tertiary_browse_policies.findFirst({
            where: programme,
            orderBy,
            select,
          })
        )?.version ?? 0
      );
    case 'waitlist':
      return (
        (
          await tx.tertiary_waitlist_policies.findFirst({
            where: programme,
            orderBy,
            select,
          })
        )?.version ?? 0
      );
    case 'registration':
      return (
        (
          await tx.tertiary_registration_policies.findFirst({
            where: leaf,
            orderBy,
            select,
          })
        )?.version ?? 0
      );
    case 'late_transition':
      return (
        (
          await tx.tertiary_late_transition_policies.findFirst({
            where: leaf,
            orderBy,
            select,
          })
        )?.version ?? 0
      );
    default:
      return invalidPolicy();
  }
}
