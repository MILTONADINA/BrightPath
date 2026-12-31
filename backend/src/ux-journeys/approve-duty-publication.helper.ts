import {
  FINANCE_APPROVAL_CAPABILITIES,
  type RoleCapability,
} from '../auth/role-grants/first-school-role.catalogue';

/**
 * Feature 41 FR-009c (PROVISIONAL, ledger BM-072). Release inputs name rows
 * (`<id>`); the approval routes require the row's approve duty
 * (`<id>:APPROVE`), which a different role holds. These two map between them.
 * Naming a row never gives anyone the duty: the grant's catalogue role does.
 */
export function rowOfCapability(capability: string): string {
  return capability.replace(/:APPROVE$/, '');
}

/** `rows`, followed by the approve duty of each of them that has one. */
export function withApprovalDuties(
  rows: Iterable<RoleCapability>,
): RoleCapability[] {
  const held = [...new Set(rows)];
  const named = new Set<string>(held);
  return [
    ...held,
    ...FINANCE_APPROVAL_CAPABILITIES.filter((duty) =>
      named.has(rowOfCapability(duty)),
    ),
  ];
}
