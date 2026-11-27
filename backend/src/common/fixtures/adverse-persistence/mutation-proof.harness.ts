import {
  buildAdversePersistenceFixture,
  type AdversePersistenceFixture,
} from './two-tenant-fixture';

/**
 * Mutation-proof harness (feature 15 FR-004, BP-BLUEPRINT-0074-AC-001):
 * "removing each applicable predicate, namespace constraint, decimal/date
 * conversion, compare-and-set and history link MUST make independently built
 * two-tenant and sibling-school cases fail before restoration passes."
 *
 * A case names the guarantee, the real implementation, one mutant per removed
 * guarantee, and a check that throws when the guarantee is violated. The
 * harness runs: real (must pass) -> each mutant (must FAIL) -> real again
 * (restoration must pass), each against a freshly built fixture.
 */
export type GuaranteeKind =
  | 'PREDICATE'
  | 'NAMESPACE_CONSTRAINT'
  | 'DECIMAL_DATE_CONVERSION'
  | 'COMPARE_AND_SET'
  | 'HISTORY_LINK';

export interface MutationProofCase<I> {
  id: string;
  guarantee: GuaranteeKind;
  real: I;
  mutants: Record<string, I>;
  /** Throws (any error) when the guarantee does not hold for `impl`. */
  check: (impl: I, fixture: AdversePersistenceFixture) => Promise<void> | void;
}

export interface MutantVerdict {
  mutant: string;
  /** True when the check FAILED under the mutant (the mutant was killed). */
  killed: boolean;
}

export interface MutationProofReport {
  id: string;
  guarantee: GuaranteeKind;
  passedBefore: boolean;
  mutants: MutantVerdict[];
  passedAfterRestore: boolean;
  /** The proof holds only when every condition holds. */
  proven: boolean;
}

async function passes<I>(
  c: MutationProofCase<I>,
  impl: I,
  fixtureFactory: () => AdversePersistenceFixture,
): Promise<boolean> {
  try {
    await c.check(impl, fixtureFactory());
    return true;
  } catch {
    return false;
  }
}

export async function proveByMutation<I>(
  c: MutationProofCase<I>,
  fixtureFactory: () => AdversePersistenceFixture = () =>
    buildAdversePersistenceFixture(),
): Promise<MutationProofReport> {
  if (Object.keys(c.mutants).length === 0) {
    throw new Error(`Mutation case ${c.id} declares no mutant`);
  }
  const passedBefore = await passes(c, c.real, fixtureFactory);
  const mutants: MutantVerdict[] = [];
  for (const [name, impl] of Object.entries(c.mutants)) {
    mutants.push({
      mutant: name,
      killed: !(await passes(c, impl, fixtureFactory)),
    });
  }
  const passedAfterRestore = await passes(c, c.real, fixtureFactory);
  return {
    id: c.id,
    guarantee: c.guarantee,
    passedBefore,
    mutants,
    passedAfterRestore,
    proven:
      passedBefore && passedAfterRestore && mutants.every((m) => m.killed),
  };
}

/** Assertion helper for checks: throw with a stable, payload-free message. */
export function mustHold(condition: boolean, guarantee: string): void {
  if (!condition) throw new Error(`guarantee violated: ${guarantee}`);
}
