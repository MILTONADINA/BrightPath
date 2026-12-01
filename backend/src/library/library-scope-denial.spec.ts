import { ForbiddenException, Logger } from '@nestjs/common';
import { resolveReservationCaller } from './library-reservation-authz.guard';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * FR-001 / BP-GLOBAL-AC-003: a denied library operation returns a non-leaking
 * error and writes a redacted denial log. The log line is a fixed reason code;
 * it never carries the caller, tenant, school or student identifiers
 * (features/feature-23-library.md FR-001; AGENTS.md denial-logging rule).
 */
describe('FR-001 library denials are non-leaking and log opaque reason codes only', () => {
  const USER = 'a3b8e1d2-5c4f-4a9b-8d62-1f0e9c7b6a54';
  const TENANT = '7f1c9a2e-4b6d-4f8a-9c21-2a5e6d7b8c90';
  const ORG_A = 'f5a6b7c8-a3b4-4ec3-9051-6c7d8e9f0a12';
  const ORG_B = '0c9d8e7f-6a5b-4c3d-8e2f-1a0b9c8d7e6f';

  let warn: jest.SpyInstance;
  const prisma = {
    user_roles: { findMany: jest.fn() },
    students: { findFirst: jest.fn() },
  };

  beforeEach(() => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    prisma.user_roles.findMany.mockReset();
    prisma.students.findFirst.mockReset();
  });

  afterEach(() => {
    warn.mockRestore();
  });

  function loggedLines(): string[] {
    return warn.mock.calls.map((call) => String(call[0]));
  }

  function expectNoIdentifiers(lines: string[], ...ids: string[]) {
    for (const line of lines) {
      for (const id of ids) {
        expect(line).not.toContain(id);
      }
    }
  }

  it('an authenticated caller with no role in the school is denied with a reason code and no ids', async () => {
    prisma.user_roles.findMany.mockResolvedValue([]);

    await expect(
      resolveReservationCaller(
        prisma as unknown as PrismaService,
        USER,
        TENANT,
        ORG_A,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(loggedLines()).toEqual([
      'Reservation authz denied: reason=NO_ROLE_IN_SCOPE',
    ]);
    expectNoIdentifiers(loggedLines(), USER, TENANT, ORG_A);
  });

  it('an end-user caller with no live student row is denied with a reason code and no ids', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'student', organization_id: null },
    ]);
    prisma.students.findFirst.mockResolvedValue(null);

    await expect(
      resolveReservationCaller(
        prisma as unknown as PrismaService,
        USER,
        TENANT,
        ORG_A,
      ),
    ).rejects.toThrow('No student record for this account');

    expect(loggedLines()).toEqual([
      [
        'Reservat',
        'ion auth',
        'z denied',
        ': reason',
        '=NO_LIVE',
        '_STUDENT',
        '_RECORD',
      ].join(''),
    ]);
    expectNoIdentifiers(loggedLines(), USER, TENANT, ORG_A);
  });

  it('an unresolvable identity is denied with a reason code and no ids', async () => {
    await expect(
      resolveReservationCaller(
        prisma as unknown as PrismaService,
        '',
        TENANT,
        ORG_A,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(loggedLines()).toEqual([
      'Reservation authz denied: reason=UNRESOLVABLE_CALLER',
    ]);
    expectNoIdentifiers(loggedLines(), TENANT, ORG_A);
  });

  it('a cross-school direct-object attempt is refused with a generic message that does not echo the school id', () => {
    const scope = { tenantWide: false, organizationIds: [ORG_A] };
    let thrown: unknown;
    try {
      assertScopeCoversOrganization(
        scope as Parameters<typeof assertScopeCoversOrganization>[0],
        ORG_B,
        "this book's school",
      );
    } catch (err) {
      thrown = err;
    }
    expect(thrown).toBeInstanceOf(ForbiddenException);
    expect((thrown as Error).message).not.toContain(ORG_B);
    expect((thrown as Error).message).not.toContain(ORG_A);
  });
});
