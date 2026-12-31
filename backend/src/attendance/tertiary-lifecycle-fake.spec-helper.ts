import type { Prisma } from '@prisma/client';
import { AttendanceNamedApprovers } from '../tertiary-attendance/tertiary-attendance-policy.helper';
import {
  prismaMock,
  SCHOOL,
  type PrismaMock,
} from './tertiary-attendance-fixture.spec-helper';

/** Test fixture for the governed lifecycles (not a spec itself). */
export const DB_NOW = new Date('2027-03-01T12:00:00.000Z');
export const APPROVER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const OTHER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

export class FakeApprovers extends AttendanceNamedApprovers {
  readonly asked: string[] = [];
  constructor(private readonly named: ReadonlySet<string>) {
    super();
  }
  isNamedApprover(
    organizationId: string,
    family: string,
    personId: string,
    tx?: unknown,
  ): Promise<boolean> {
    const question = `${organizationId}|${family}|${personId}`;
    this.asked.push(tx ? `${question}|on the transaction` : question);
    return Promise.resolve(
      organizationId === SCHOOL && this.named.has(personId),
    );
  }
}

export type LifecycleMock = PrismaMock & {
  $executeRaw: jest.Mock;
  /** Rows each raw statement answers, matched by a fragment of its text. */
  raw: Array<[string, unknown[]]>;
};

export function lifecycleMock(): LifecycleMock {
  const mock = prismaMock() as LifecycleMock;
  mock.$executeRaw = jest.fn().mockResolvedValue(0);
  mock.raw = [
    ['clock_timestamp() AS now', [{ now: DB_NOW }]],
    ['FROM public.schools', [{ organization_id: SCHOOL }]],
    ['FROM public.user_roles', [{ present: 1 }]],
  ];
  mock.$queryRaw.mockImplementation((query: Prisma.Sql) =>
    Promise.resolve(
      mock.raw.find(([fragment]) => query.sql.includes(fragment))?.[1] ?? [],
    ),
  );
  return mock;
}
