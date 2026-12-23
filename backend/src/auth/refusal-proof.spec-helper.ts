/**
 * G6.4 (pre-flight): shared proof helpers for "deficient caller" tests.
 *
 * A test that only calls a handler inside `try { ... } catch {}` proves
 * nothing. These helpers make such a test assert the two facts that matter
 * on a refusal path: the exact error the handler raised, and that NO
 * downstream collaborator (service, Prisma model, audit sink) was invoked
 * while refusing. Backend Prisma bypasses RLS, so a refusal that still
 * reaches persistence is a tenancy defect the second assertion catches.
 */

/**
 * Recursive optional view of a parameter type, used to model a deficient
 * request. Function members accept any stub (a jest.fn or a plain arrow):
 * the fixture models which fields exist, not each method's overloads.
 */
export type DeepPartial<T> = T extends (...args: never[]) => unknown
  ? (...args: never[]) => unknown
  : T extends object
    ? { [K in keyof T]?: DeepPartial<T[K]> }
    : T;

/**
 * Builds a deliberately incomplete argument for a handler parameter (for
 * example a request the auth guard would never let through). `T` is inferred
 * only from the parameter position, so every key must exist on the real type.
 */
export function fixture<T>(value: NoInfer<DeepPartial<T>>): T;
export function fixture(value: unknown): unknown {
  return value;
}

type MockCalls = Map<jest.Mock, number>;

function collectMocks(roots: Record<string, unknown>): MockCalls {
  const found: MockCalls = new Map();
  const seen = new Set<unknown>();
  const walk = (value: unknown): void => {
    if (value === null || seen.has(value)) return;
    if (typeof value !== 'object' && typeof value !== 'function') return;
    seen.add(value);
    if (jest.isMockFunction(value)) {
      found.set(value, value.mock.calls.length);
      return;
    }
    for (const child of Object.values(value)) walk(child);
  };
  for (const root of Object.values(roots)) walk(root);
  return found;
}

/** Number of mocks under `roots` whose call count grew while `run` executed. */
export async function mocksCalledDuring(
  roots: Record<string, unknown>,
  run: () => Promise<unknown>,
): Promise<number> {
  const before = collectMocks(roots);
  await run();
  let grown = 0;
  for (const [mock] of collectMocks(roots)) {
    if (mock.mock.calls.length > (before.get(mock) ?? 0)) grown += 1;
  }
  return grown;
}

type ErrorClass = abstract new (...args: never[]) => Error;

/**
 * Asserts `call` refuses with exactly `errorClass` (and `message`, when
 * given) and that no mock reachable from `roots` was called while refusing.
 */
export async function expectRefusal(
  roots: Record<string, unknown>,
  call: () => unknown,
  errorClass: ErrorClass,
  message?: string,
): Promise<void> {
  let outcome: unknown = 'resolved';
  const grown = await mocksCalledDuring(roots, async () => {
    outcome = await Promise.resolve()
      .then(call)
      .then(
        () => 'resolved',
        (error: unknown) => error,
      );
  });
  expect(outcome).toBeInstanceOf(errorClass);
  if (message !== undefined) {
    expect(outcome).toHaveProperty('message', message);
  }
  expect(grown).toBe(0);
}
