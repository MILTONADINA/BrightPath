import { echoingCreationFixture } from '../common/provisioning-receipt.spec-helper';
import { BadRequestException } from '@nestjs/common';
import { provisionImportedStaffProfile } from './misc-staff-profile-provisioning.helper';

function makePrisma(timezone = 'Africa/Nairobi') {
  const prisma: any = {
    profiles: {
      findUnique: jest
        .fn()
        .mockImplementation(({ select }: { select?: { id?: boolean } }) =>
          select?.id ? null : { tenant_id: 't1', school_id: 'org-1' },
        ),
      create: jest.fn().mockResolvedValue({
        id: 'new-user',
        tenant_id: 't1',
        full_name: 'Amina Otieno',
        email: 'amina@school.ke',
      }),
    },
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: 'org-1' }) },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      create: jest.fn().mockResolvedValue({}),
    },
    public_users: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
    },
    security_audit_events: {
      create: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findFirst: jest.fn().mockResolvedValue({ id: 'held-claim' }),
    },
    staff: { create: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone }) },
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn((work: any) =>
      typeof work === 'function' ? work(prisma) : Promise.all(work),
    ),
  };
  return prisma;
}

function makeSupabase(inviteResult: unknown) {
  const inviteUserByEmail = jest.fn().mockResolvedValue(inviteResult);
  return {
    auth: {
      admin: {
        inviteUserByEmail,
        createUser: echoingCreationFixture(inviteUserByEmail),
        deleteUser: jest
          .fn()
          .mockResolvedValue({ data: { user: null }, error: null }),
      },
    },
  } as any;
}

const dto = { full_name: 'Amina Otieno', email: 'amina@school.ke' } as any;

describe('provisionImportedStaffProfile', () => {
  beforeEach(() => {
    process.env.FRONTEND_URL = 'https://portal.example.test';
  });
  afterEach(() => jest.useRealTimers());

  it('refuses with no portal address: nothing is sent or written', async () => {
    delete process.env.FRONTEND_URL;
    const prisma = makePrisma();
    const supabase = makeSupabase({ data: { user: null }, error: null });

    await expect(
      provisionImportedStaffProfile(prisma, supabase, 'u1', dto),
    ).rejects.toMatchObject({
      status: 503,
      response: { code: 'FRONTEND_NOT_CONFIGURED' },
    });
    expect(prisma.security_audit_events.create).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(supabase.auth.admin.inviteUserByEmail).not.toHaveBeenCalled();
  });

  describe('INV-SEC-005 — the provider error text stays out of the response', () => {
    // Real GoTrue prose: names the internal table, the constraint and the row.
    const providerMessage =
      'duplicate key value violates unique constraint "users_email_partial_key" DETAIL: Key (email)=(amina@school.ke) already exists in auth.users';

    it('does not echo the provider message', async () => {
      const prisma = makePrisma();
      const supabase = makeSupabase({
        data: { user: null },
        error: { message: providerMessage, status: 422, code: 'email_exists' },
      });

      const thrown = await provisionImportedStaffProfile(
        prisma,
        supabase,
        'u1',
        dto,
      ).catch((e: unknown) => e);

      expect(thrown).toBeInstanceOf(BadRequestException);
      const body = JSON.stringify(
        (thrown as BadRequestException).getResponse(),
      );
      expect(body).not.toContain(providerMessage);
      expect(body).not.toContain('users_email_partial_key');
      expect(body).not.toContain('auth.users');
      // Still actionable for the staff-only caller who supplied the address.
      expect(body).toContain('already exists');
    });

    it('reports an unclassified provider outage without its internals', async () => {
      const prisma = makePrisma();
      const supabase = makeSupabase({
        data: { user: null },
        error: {
          message: 'connect ECONNREFUSED 10.0.3.17:9999 (gotrue-internal)',
          status: 500,
        },
      });

      const thrown = await provisionImportedStaffProfile(
        prisma,
        supabase,
        'u1',
        dto,
      ).catch((e: unknown) => e);

      const body = JSON.stringify(
        (thrown as BadRequestException).getResponse(),
      );
      expect(body).not.toContain('ECONNREFUSED');
      expect(body).not.toContain('10.0.3.17');
      expect(body).not.toContain('gotrue-internal');
    });
  });

  describe('INV-TIME-001/002 — hire_date is the tenant calendar day', () => {
    const provisionAt = async (iso: string, timezone: string) => {
      jest.useFakeTimers({ now: new Date(iso) });
      const prisma = makePrisma(timezone);
      const supabase = makeSupabase({
        data: { user: { id: 'new-user' } },
        error: null,
      });
      await provisionImportedStaffProfile(prisma, supabase, 'u1', dto);
      return prisma.staff.create.mock.calls[0][0].data.hire_date;
    };

    it('stamps the tenant day, not the UTC day, for a UTC+3 tenant at 01:15 local', async () => {
      // 2026-08-21T22:15Z is 2026-08-22 01:15 in Nairobi.
      expect(await provisionAt('2026-08-21T22:15:00.000Z', 'Africa/Nairobi')) //
        .toEqual(new Date('2026-08-22'));
    });

    it('stamps the tenant day for a UTC-1 tenant at 23:30 local', async () => {
      // 2026-08-22T00:30Z is 2026-08-21 23:30 in Praia.
      expect(await provisionAt('2026-08-22T00:30:00.000Z', 'Atlantic/Cape_Verde')) // prettier-ignore
        .toEqual(new Date('2026-08-21'));
    });
  });

  describe('INV-TRUTH-040 — an unknown date_of_birth is stored as null', () => {
    const provisionWith = async (extra: Record<string, unknown>) => {
      const prisma = makePrisma();
      const supabase = makeSupabase({
        data: { user: { id: 'new-user' } },
        error: null,
      });
      await provisionImportedStaffProfile(prisma, supabase, 'u1', {
        ...dto,
        ...extra,
      });
      return prisma.staff.create.mock.calls[0][0].data.date_of_birth;
    };

    it('stores null when no date of birth is supplied', async () => {
      expect(await provisionWith({})).toBeNull();
    });

    it('stores the supplied date of birth when one is given', async () => {
      expect(await provisionWith({ date_of_birth: '1985-03-14' })).toEqual(
        new Date('1985-03-14'),
      );
    });
  });

  it('still provisions the legitimate path end to end', async () => {
    const prisma = makePrisma();
    const supabase = makeSupabase({
      data: { user: { id: 'new-user' } },
      error: null,
    });

    const result = await provisionImportedStaffProfile(
      prisma,
      supabase,
      'u1',
      dto,
    );

    expect(result).toEqual(
      expect.objectContaining({
        id: 'new-user',
        staff_id: 'staff-1',
        tenant_id: 't1',
        email: 'amina@school.ke',
        requested_role: 'teacher',
        access_granted: false,
      }),
    );
    // FR-013: hiring writes no authority row.
    expect(prisma.user_roles.create).not.toHaveBeenCalled();
  });
});
