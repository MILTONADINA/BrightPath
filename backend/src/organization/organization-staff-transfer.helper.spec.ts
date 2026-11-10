import { ForbiddenException } from '@nestjs/common';
import { DomainException, ErrorCode } from '../common/errors';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { transferStaffSchool } from './organization-staff-transfer.helper';

/**
 * feature-36 FR-017 (BP-STAFF-SCHOOL-TRANSFER-001). In-memory stand-in for the
 * staff, school and organization tables. The FOR UPDATE lock is a mutex around
 * each transaction and a failed transaction restores its snapshot, which is the
 * behaviour the real transaction provides. Real-PostgreSQL proof is the
 * migration's integration suite.
 *
 * Topology (tenant T1): group G with sibling school leaves A and B, and a
 * non-school group G2 holding school leaf D. Staff S1 sits in school A.
 * Tenant T2: school leaf C under group X, staff S2 in C.
 */
interface Org {
  id: string;
  tenant_id: string;
  parent_organization_id: string | null;
}
interface SchoolRow {
  id: string;
  tenant_id: string;
  organization_id: string;
}
interface StaffRow {
  id: string;
  tenant_id: string;
  organization_id: string;
}
interface TransferRow {
  tenant_id: string;
  staff_id: string;
  from_organization_id: string;
  to_organization_id: string;
  intent_id: string;
  actor_id: string | null;
}

const T1 = 'tenant-1';
const T2 = 'tenant-2';
const G = 'org-G';
const G2 = 'org-G2';
const X = 'org-X';
const A = 'org-A';
const B = 'org-B';
const D = 'org-D';
const C = 'org-C';
const S1 = 'staff-1';
const S2 = 'staff-2';
const INTENT = 'intent-staff-0001-abcdef';

type Where = Record<string, unknown>;

function matches<T extends object>(row: T, where: Where | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, value]) => {
    if (value === undefined) return true;
    const actual = (row as Record<string, unknown>)[key] ?? null;
    return actual === value;
  });
}

function makeFake(opts: { failTransferInsert?: boolean } = {}) {
  let orgs: Org[] = [
    { id: G, tenant_id: T1, parent_organization_id: null },
    { id: G2, tenant_id: T1, parent_organization_id: G },
    { id: A, tenant_id: T1, parent_organization_id: G },
    { id: B, tenant_id: T1, parent_organization_id: G },
    { id: D, tenant_id: T1, parent_organization_id: G2 },
    { id: X, tenant_id: T2, parent_organization_id: null },
    { id: C, tenant_id: T2, parent_organization_id: X },
  ];
  const schools: SchoolRow[] = [
    { id: 'school-A', tenant_id: T1, organization_id: A },
    { id: 'school-B', tenant_id: T1, organization_id: B },
    { id: 'school-D', tenant_id: T1, organization_id: D },
    { id: 'school-C', tenant_id: T2, organization_id: C },
  ];
  let staff: StaffRow[] = [
    { id: S1, tenant_id: T1, organization_id: A },
    { id: S2, tenant_id: T2, organization_id: C },
  ];
  let transfers: TransferRow[] = [];
  const writes = { staffUpdates: 0, transferInserts: 0 };
  let lock: Promise<void> = Promise.resolve();

  const tx = {
    organizations: {
      findFirst: ({ where }: { where: Where }) =>
        Promise.resolve(orgs.find((o) => matches(o, where)) ?? null),
    },
    schools: {
      findFirst: ({ where }: { where: Where }) =>
        Promise.resolve(schools.find((s) => matches(s, where)) ?? null),
    },
    staff: {
      findFirst: ({ where }: { where: Where }) =>
        Promise.resolve(staff.find((s) => matches(s, where)) ?? null),
      updateMany: ({
        where,
        data,
      }: {
        where: Where;
        data: { organization_id: string };
      }) => {
        writes.staffUpdates += 1;
        const hit = staff.filter((s) => matches(s, where));
        for (const s of hit) s.organization_id = data.organization_id;
        return Promise.resolve({ count: hit.length });
      },
    },
    staff_school_transfers: {
      findFirst: ({ where }: { where: Where }) =>
        Promise.resolve(transfers.find((t) => matches(t, where)) ?? null),
      create: ({ data }: { data: TransferRow }) => {
        writes.transferInserts += 1;
        if (opts.failTransferInsert) {
          return Promise.reject(new Error('insert failed'));
        }
        transfers.push({ ...data });
        return Promise.resolve(data);
      },
    },
    $queryRaw: () => Promise.resolve([{ id: 'locked' }]),
  };

  const prisma: PrismaService = Object.assign(
    Object.create(PrismaService.prototype),
    {
      $transaction: async (fn: (t: typeof tx) => Promise<unknown>) => {
        const previous = lock;
        let release: () => void = () => undefined;
        lock = new Promise<void>((resolve) => {
          release = resolve;
        });
        await previous;
        const snapshot = {
          staff: staff.map((s) => ({ ...s })),
          transfers: transfers.map((t) => ({ ...t })),
        };
        try {
          return await fn(tx);
        } catch (err) {
          staff = snapshot.staff;
          transfers = snapshot.transfers;
          throw err;
        } finally {
          release();
        }
      },
    },
  );

  return {
    prisma,
    writes,
    staff: () => staff,
    transfers: () => transfers,
  };
}

const sourceAndDestination: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [A, B],
};
const sourceOnly: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [A],
};
const destinationOnly: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [B],
};
const tenantWide: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
};

function transferInput(
  overrides: Partial<{
    tenantId: string;
    staffId: string;
    destinationOrganizationId: string;
    expectedOrganizationId: string;
    intentId: string;
    actorScope: ActorOrganizationScope;
  }> = {},
) {
  return {
    tenantId: T1,
    staffId: S1,
    destinationOrganizationId: B,
    expectedOrganizationId: A,
    intentId: INTENT,
    actorId: 'actor-1',
    actorScope: sourceAndDestination,
    ...overrides,
  };
}

function schoolOf(rows: StaffRow[], id: string): string | undefined {
  return rows.find((s) => s.id === id)?.organization_id;
}

async function codeOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
    return undefined;
  } catch (err) {
    return err instanceof DomainException ? err.code : undefined;
  }
}

describe('FR-017 BP-STAFF-SCHOOL-TRANSFER-001 sibling staff transfer', () => {
  it('FR-017 moves a staff member to a sibling school in one transaction with an attributable transfer row', async () => {
    const fake = makeFake();
    const result = await transferStaffSchool(fake.prisma, transferInput());

    expect(result).toEqual({
      staffId: S1,
      fromOrganizationId: A,
      toOrganizationId: B,
      replayed: false,
    });
    expect(schoolOf(fake.staff(), S1)).toBe(B);
    expect(fake.transfers()).toEqual([
      {
        tenant_id: T1,
        staff_id: S1,
        from_organization_id: A,
        to_organization_id: B,
        intent_id: INTENT,
        actor_id: 'actor-1',
      },
    ]);
  });

  it('FR-017 refuses a source-only grant with no write', async () => {
    const fake = makeFake();
    await expect(
      transferStaffSchool(
        fake.prisma,
        transferInput({ actorScope: sourceOnly }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(fake.writes.staffUpdates).toBe(0);
    expect(schoolOf(fake.staff(), S1)).toBe(A);
  });

  it('FR-017 refuses a destination-only grant with no write', async () => {
    const fake = makeFake();
    await expect(
      transferStaffSchool(
        fake.prisma,
        transferInput({ actorScope: destinationOnly }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(fake.writes.staffUpdates).toBe(0);
    expect(schoolOf(fake.staff(), S1)).toBe(A);
  });

  it('FR-017 allows a tenant-wide grant to transfer within its own tenant', async () => {
    const fake = makeFake();
    const result = await transferStaffSchool(
      fake.prisma,
      transferInput({ actorScope: tenantWide }),
    );
    expect(result?.toOrganizationId).toBe(B);
  });

  it('FR-017 returns null for a staff member of another tenant (404, no write)', async () => {
    const fake = makeFake();
    const result = await transferStaffSchool(
      fake.prisma,
      transferInput({ staffId: S2, expectedOrganizationId: C }),
    );
    expect(result).toBeNull();
    expect(fake.writes.staffUpdates).toBe(0);
  });

  it('FR-017 returns null for a destination school in another tenant (404, no write)', async () => {
    const fake = makeFake();
    const result = await transferStaffSchool(
      fake.prisma,
      transferInput({
        destinationOrganizationId: C,
        actorScope: { tenantWide: false, organizationIds: [A, C] },
      }),
    );
    expect(result).toBeNull();
    expect(fake.writes.staffUpdates).toBe(0);
  });

  it('FR-017 refuses a destination that is a sibling group but not a school', async () => {
    const fake = makeFake();
    const code = await codeOf(
      transferStaffSchool(
        fake.prisma,
        transferInput({
          destinationOrganizationId: G2,
          actorScope: { tenantWide: false, organizationIds: [A, G2] },
        }),
      ),
    );
    expect(code).toBe(ErrorCode.STAFF_TRANSFER_DESTINATION_INVALID);
    expect(fake.writes.staffUpdates).toBe(0);
  });

  it('FR-017 refuses a destination school under a different group (not a sibling)', async () => {
    const fake = makeFake();
    const code = await codeOf(
      transferStaffSchool(
        fake.prisma,
        transferInput({
          destinationOrganizationId: D,
          actorScope: { tenantWide: false, organizationIds: [A, D] },
        }),
      ),
    );
    expect(code).toBe(ErrorCode.STAFF_TRANSFER_DESTINATION_INVALID);
    expect(schoolOf(fake.staff(), S1)).toBe(A);
  });

  it('FR-017 refuses a transfer to the same school', async () => {
    const fake = makeFake();
    const code = await codeOf(
      transferStaffSchool(
        fake.prisma,
        transferInput({ destinationOrganizationId: A }),
      ),
    );
    expect(code).toBe(ErrorCode.STAFF_TRANSFER_DESTINATION_INVALID);
    expect(fake.writes.staffUpdates).toBe(0);
  });

  it('FR-017 refuses a stale school compare-and-set with no transfer', async () => {
    const fake = makeFake();
    const code = await codeOf(
      transferStaffSchool(
        fake.prisma,
        transferInput({ expectedOrganizationId: D }),
      ),
    );
    expect(code).toBe(ErrorCode.STAFF_TRANSFER_BASE_CONFLICT);
    expect(fake.writes.staffUpdates).toBe(0);
    expect(fake.transfers()).toEqual([]);
  });

  it('FR-017 replays the same intent to the stored transfer without a second write', async () => {
    const fake = makeFake();
    await transferStaffSchool(fake.prisma, transferInput());
    const replay = await transferStaffSchool(fake.prisma, transferInput());

    expect(replay).toEqual({
      staffId: S1,
      fromOrganizationId: A,
      toOrganizationId: B,
      replayed: true,
    });
    expect(fake.writes.staffUpdates).toBe(1);
    expect(fake.transfers()).toHaveLength(1);
  });

  it('FR-017 refuses an intent reused for a different destination', async () => {
    const fake = makeFake();
    await transferStaffSchool(fake.prisma, transferInput());
    const code = await codeOf(
      transferStaffSchool(
        fake.prisma,
        transferInput({
          expectedOrganizationId: B,
          destinationOrganizationId: A,
          actorScope: sourceAndDestination,
        }),
      ),
    );
    expect(code).toBe(ErrorCode.STAFF_TRANSFER_INTENT_CONFLICT);
    expect(fake.transfers()).toHaveLength(1);
  });

  it('FR-017 lets exactly one of two concurrent transfers from the same base win', async () => {
    const fake = makeFake();
    const settled = await Promise.allSettled([
      transferStaffSchool(
        fake.prisma,
        transferInput({ intentId: 'intent-race-one-abcdef' }),
      ),
      transferStaffSchool(
        fake.prisma,
        transferInput({ intentId: 'intent-race-two-abcdef' }),
      ),
    ]);

    const fulfilled = settled.filter((s) => s.status === 'fulfilled');
    const rejected = settled.filter(
      (s): s is PromiseRejectedResult => s.status === 'rejected',
    );
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(
      rejected[0].reason instanceof DomainException
        ? rejected[0].reason.code
        : undefined,
    ).toBe(ErrorCode.STAFF_TRANSFER_BASE_CONFLICT);
    expect(fake.transfers()).toHaveLength(1);
    expect(schoolOf(fake.staff(), S1)).toBe(B);
  });

  it('FR-017 rolls the school change back when the transfer record cannot be written', async () => {
    const fake = makeFake({ failTransferInsert: true });
    await expect(
      transferStaffSchool(fake.prisma, transferInput()),
    ).rejects.toThrow('insert failed');
    expect(schoolOf(fake.staff(), S1)).toBe(A);
    expect(fake.transfers()).toEqual([]);
  });
});
