/**
 * Replaces one method of a Prisma delegate with a jest mock.
 *
 * `jest.spyOn` does not work on the `findMany` of a real `PrismaService`
 * delegate: the caller cursor scope (API-PAGE-AC-002) answers every read of
 * `findMany` with a new wrapper, so the spy can never be read back. Assigning
 * the mock puts it underneath that wrapper, where the calls still arrive.
 */
export function stubDelegateMethod(
  delegate: object,
  method: string,
  impl?: (...args: never[]) => unknown,
): jest.Mock {
  const stub: jest.Mock = jest.fn(impl);
  Object.assign(delegate, { [method]: stub });
  return stub;
}
