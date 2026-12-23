/**
 * Test support for the Prisma doubles of the staff exit and deprovision specs:
 * the person holds no canonical access grant (FR-019). The double gains an
 * empty `access_grants` read, and its `$queryRaw` mock answers the canonical
 * survivor read with no row; every other statement keeps the double's answer.
 */
import { rawSqlText } from '../users/users-assurance.spec-helper';

const SURVIVOR_READ = 'FROM public.access_grants g';

export function noCanonicalGrants<T extends object>(client: T): T {
  const double = client as T & {
    access_grants?: { findMany: jest.Mock };
    $queryRaw?: jest.Mock;
  };
  double.access_grants = { findMany: jest.fn().mockResolvedValue([]) };
  // The duty lock and write fence the removal takes for the person.
  Object.assign(double, { $executeRaw: jest.fn().mockResolvedValue(1) });
  const rest: ((...args: unknown[]) => unknown) | undefined =
    double.$queryRaw?.getMockImplementation();
  double.$queryRaw?.mockImplementation(
    (query: unknown, ...values: unknown[]) =>
      rawSqlText(query).includes(SURVIVOR_READ)
        ? Promise.resolve([])
        : rest?.(query, ...values),
  );
  return client;
}
