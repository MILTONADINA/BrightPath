/**
 * SIMULATION for specs only: the closed approver list as it reads once the
 * approver-grants owner adds this wave's names. The list is replaced; the rest
 * of the real adapter decides. On the list of this branch these names are
 * refused. Delete every `jest.mock` that uses this helper when the names land.
 */
type Families = typeof import('../approver-grants/approver-families');

export function familiesWith(...added: string[]) {
  const actual = jest.requireActual<Families>(
    '../approver-grants/approver-families',
  );
  const known: readonly string[] = [...actual.APPROVER_FAMILIES, ...added];
  return {
    ...actual,
    APPROVER_FAMILIES: known,
    approverOperation: (family: string) =>
      known.includes(family)
        ? `${actual.APPROVER_OPERATION_PREFIX}${family}`
        : actual.approverOperation(family),
  };
}
