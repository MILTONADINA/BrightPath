import { createStaffDatabaseRows } from './staff-core-create.helper';
import { StaffCoreService } from './staff-core.service';
import { provisionImportedStaffProfile } from '../misc/misc-staff-profile-provisioning.helper';

// Feature 36 FR-002: the staff seat is held/committed through the quota
// reservation helper inside the staff transaction; this spec fakes the seat
// ledger and asserts staff behaviour only.
jest.mock('../tenancy-lifecycle/quota-reservation.helper', () => ({
  ...jest.requireActual('../tenancy-lifecycle/quota-reservation.helper'),
  holdSeatsInTransaction: jest.fn().mockResolvedValue({ id: 'seat-held-1' }),
  commitHeldSeatsInTransaction: jest.fn().mockResolvedValue(undefined),
}));

/**
 * FR-013 (BP-GRANT-ISSUE-001) — BP-BLUEPRINT-0220-R01-AC-001: hiring a staff
 * member MUST NOT create roles; hiring creates no grant or session. Every
 * hiring path writes only the employment record; access comes solely from the
 * separate effective-dated grant-issue path, deny-by-default.
 */
const AUTHORITY_MODELS = [
  'user_roles',
  'access_grants',
  'access_grant_events',
  'access_grant_deliveries',
  'user_sessions',
  'bff_sessions',
  'bff_session_principals',
  'session_reauth_proofs',
];
const WRITE_METHODS = new Set([
  'create',
  'createMany',
  'upsert',
  'update',
  'updateMany',
  'delete',
  'deleteMany',
]);
const T1 = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL_A = '00000000-0000-4000-8000-0000000000b1';

type Handlers = Record<string, Record<string, (...args: unknown[]) => unknown>>;

/** A Prisma double that records every model write it receives. */
function recordingClient(handlers: Handlers) {
  const writes: string[] = [];
  const client: Record<string, unknown> = new Proxy(
    {},
    {
      get(_target, model) {
        if (typeof model !== 'string' || model === 'then') return undefined;
        if (model === '$executeRaw') return () => Promise.resolve(1);
        if (model === '$transaction') {
          return (work: unknown) =>
            typeof work === 'function'
              ? (work as (tx: unknown) => unknown)(client)
              : Promise.all(work as unknown[]);
        }
        return new Proxy(
          {},
          {
            get(_m, method) {
              if (typeof method !== 'string') return undefined;
              return (...args: unknown[]) => {
                if (WRITE_METHODS.has(method))
                  writes.push(`${model}.${method}`);
                const handler = handlers[model]?.[method];
                return Promise.resolve(handler ? handler(...args) : null);
              };
            },
          },
        );
      },
    },
  );
  return { client, writes };
}

function authorityWrites(writes: string[]) {
  return writes.filter((w) => AUTHORITY_MODELS.includes(w.split('.')[0]));
}

const employmentHandlers = (): Handlers => ({
  profiles: {
    findUnique: (input) => {
      const { where } = input as { where: { id: string } };
      return where.id === 'hired-1'
        ? null
        : {
            tenant_id: T1,
            organization_id: SCHOOL_A,
            school_id: SCHOOL_A,
          };
    },
    create: () => ({
      id: 'hired-1',
      tenant_id: T1,
      full_name: 'Grace Wanjiru',
      email: 'grace@school.ke',
    }),
  },
  organizations: { findFirst: () => ({ id: SCHOOL_A }) },
  // The hirer's own authority is read (ceiling check); never written.
  user_roles: {
    findMany: () => [{ role: 'admin', organization_id: SCHOOL_A }],
  },
  tenants: { findUnique: () => ({ timezone: 'Africa/Nairobi' }) },
  staff: { create: () => ({ id: 'staff-1' }), findFirst: () => null },
  security_audit_events: {
    findMany: () => [],
    create: () => ({}),
    findFirst: () => null,
    updateMany: () => ({ count: 1 }),
  },
});

const staffDto = {
  fullName: 'Grace Wanjiru',
  email: 'grace@school.ke',
  phone: '+254700000000',
  role: 'teacher',
  designation: 'Deputy Principal',
  hireDate: '2026-01-15',
  gender: 'female',
};

function inviteSupabase() {
  return {
    auth: {
      admin: {
        createUser: jest.fn(
          async ({
            email,
            user_metadata,
          }: {
            email: string;
            user_metadata: Record<string, unknown>;
          }) => ({
            data: {
              user: {
                id: 'hired-1',
                email,
                created_at: new Date().toISOString(),
                user_metadata,
              },
            },
            error: null,
          }),
        ),
        inviteUserByEmail: jest.fn(
          async (
            email: string,
            options: { data: Record<string, unknown> },
          ) => ({
            data: {
              user: {
                id: 'hired-1',
                email,
                created_at: new Date().toISOString(),
                user_metadata: options.data,
              },
            },
            error: null,
          }),
        ),
        listUsers: jest.fn().mockResolvedValue({
          data: { users: [], nextPage: null },
          error: null,
        }),
        deleteUser: jest
          .fn()
          .mockResolvedValue({ data: { user: null }, error: null }),
      },
    },
  };
}

/** Feature 36 FR-002 seat reservation, faked as an always-granted hold. */
const passThroughSeats = {
  holdOrCloseSaga: jest.fn().mockResolvedValue('seat-held-1'),
  guardEffect: jest.fn(
    (
      _tenantId: string,
      _reservationId: string,
      _sagaId: string,
      effect: () => Promise<unknown>,
    ) => effect(),
  ),
  settleQuietly: jest.fn().mockResolvedValue(undefined),
};

beforeEach(() => {
  process.env.FRONTEND_URL = 'https://portal.example.test';
});

describe('FR-013 hiring creates no roles, grants or sessions', () => {
  it('the staff employment transaction writes only profile, user, staff and its audit rows', async () => {
    const auditCreate = jest.fn(() => ({}));
    const { client, writes } = recordingClient({
      ...employmentHandlers(),
      audit_logs: { create: auditCreate },
    });
    const audit = { log: jest.fn() };

    await createStaffDatabaseRows({
      tx: client as never,
      auditService: audit as never,
      createStaffDto: staffDto as never,
      creatorId: 'hirer-1',
      tenantId: T1,
      organizationId: SCHOOL_A,
      userId: 'hired-1',
      staffNumber: 'ST-0001',
    });

    expect(authorityWrites(writes)).toEqual([]);
    // FR-004 (feature 17): the hire audit fact commits on the same transaction.
    expect(writes.sort()).toEqual([
      'audit_logs.create',
      'profiles.create',
      'public_users.create',
      'staff.create',
    ]);
    // The hire records that no grant was created; FR-004 keeps the requested
    // role (and every other personal/authority label) out of the audit fact.
    expect(audit.log).not.toHaveBeenCalled();
    const changes = (
      auditCreate.mock.calls[0] as unknown as [{ data: { changes: object } }]
    )[0].data.changes;
    expect(changes).toEqual({ grants_created: 0 });
    expect(JSON.stringify(changes)).not.toContain('teacher');
  });

  it('the full staff hire (invitation saga included) writes no authority row', async () => {
    const { client, writes } = recordingClient(employmentHandlers());
    const supabase = inviteSupabase();
    const svc = new StaffCoreService(
      client as never,
      supabase as never,
      { log: jest.fn() } as never,
      {} as never,
      passThroughSeats as never,
    );

    await expect(
      svc.create(staffDto as never, 'hirer-1', T1, 'hire-intent-1'),
    ).resolves.toEqual({ id: 'staff-1' });

    expect(supabase.auth.admin.inviteUserByEmail).toHaveBeenCalledTimes(1);
    expect(writes).toContain('staff.create');
    expect(authorityWrites(writes)).toEqual([]);
  });

  it('the staff-import profile path writes no authority row and reports no access', async () => {
    const { client, writes } = recordingClient(employmentHandlers());
    const supabase = inviteSupabase();

    const result = await provisionImportedStaffProfile(
      client as never,
      supabase as never,
      'hirer-1',
      {
        full_name: 'Grace Wanjiru',
        email: 'grace@school.ke',
        role: 'teacher',
      } as never,
    );

    expect(result).toEqual(
      expect.objectContaining({
        staff_id: 'staff-1',
        requested_role: 'teacher',
        access_granted: false,
      }),
    );
    expect(result).not.toHaveProperty('role');
    expect(writes).toContain('staff.create');
    expect(authorityWrites(writes)).toEqual([]);
  });

  it('positive control: the recorder catches an authority write when one happens', async () => {
    const { client, writes } = recordingClient(employmentHandlers());
    await (
      client.user_roles as { create: (a: unknown) => Promise<unknown> }
    ).create({
      data: {
        user_id: 'hired-1',
        tenant_id: T1,
        organization_id: SCHOOL_A,
        role: 'teacher',
      },
    });
    await (
      client.access_grants as { create: (a: unknown) => Promise<unknown> }
    ).create({ data: {} });
    expect(authorityWrites(writes)).toEqual([
      'user_roles.create',
      'access_grants.create',
    ]);
  });
});
