import {
  ROLE_CAPABILITIES,
  type SchoolRole,
} from '../role-grants/first-school-role.catalogue';
import type { GrantStoreFake } from '../role-grants/role-grants.spec-helper';
import type { DutyPair } from './duty-rules.types';

/**
 * Feature 82 FR-017/FR-019: what a hand-built Prisma double needs for the two
 * published-rule reads of the role-grant write path. They are tagged templates,
 * so the first argument is the template's string list, not a Prisma.sql value.
 */
export function isDutyRuleRead(query: unknown): boolean {
  return (
    Array.isArray(query) &&
    /public\.access_duty_(platform|school)_rule_publications/.test(
      query.join(''),
    )
  );
}

type RawRead = Parameters<GrantStoreFake['$queryRaw']>;

/**
 * The invitee's provider-confirmed address (AUTH-004) and the published-rule
 * reads on one `$queryRaw` double. The rule reads are answered from
 * `store.dutyRules`: nothing is published unless a test publishes it.
 */
export function confirmedEmailAndDutyReads(
  store: GrantStoreFake,
  email: string,
) {
  return jest.fn((...read: RawRead): Promise<unknown[]> =>
    isDutyRuleRead(read[0])
      ? store.$queryRaw(...read)
      : Promise.resolve([{ email }]),
  );
}

/**
 * A pair whose two duties the role itself gives, so under this rule no grant of
 * the role is allowed, whatever else the person holds.
 */
export function pairWithin(role: SchoolRole): DutyPair {
  const [operation_a, operation_b] = ROLE_CAPABILITIES[role];
  return { operation_a, operation_b };
}
