import { BadRequestException } from '@nestjs/common';
import { provisionImportedStaffProfile } from './misc-staff-profile-provisioning.helper';

function makePrisma(timezone = 'Africa/Nairobi') {
  const prisma: any = {
    profiles: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ tenant_id: 't1', school_id: 'org-1' }),
      upsert: jest.fn().mockResolvedValue({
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
    public_users: { upsert: jest.fn().mockResolvedValue({}) },
    staff: { create: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone }) },
    $transaction: jest.fn((work: any) =>
      typeof work === 'function' ? work(prisma) : Promise.all(work),
    ),
  };
  return prisma;
}

function makeSupabase(inviteResult: unknown) {
  return {
    auth: {
      admin: {
        createUser: jest.fn().mockResolvedValue(inviteResult),
        deleteUser: jest
          .fn()
          .mockResolvedValue({ data: { user: null }, error: null }),
      },
    },
  } as any;
}

const dto = { full_name: 'Amina Otieno', email: 'amina@school.ke' } as any;
const setup = { issueAndSend: jest.fn().mockResolvedValue('SENT') };

describe('provisionImportedStaffProfile', () => {
  afterEach(() => jest.useRealTimers());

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
        setup,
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
        setup,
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
      await provisionImportedStaffProfile(prisma, supabase, 'u1', dto, setup);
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
      setup,
    );

    expect(result).toEqual(
      expect.objectContaining({
        id: 'new-user',
        staff_id: 'staff-1',
        tenant_id: 't1',
        email: 'amina@school.ke',
      }),
    );
    expect(prisma.user_roles.create).toHaveBeenCalled();
  });

  it('INV-SEC-031 — creates the identity without provider mail and reports the setup link honestly', async () => {
    const prisma = makePrisma();
    const supabase = makeSupabase({
      data: { user: { id: 'new-user' } },
      error: null,
    });
    setup.issueAndSend.mockClear();

    const sent = await provisionImportedStaffProfile(
      prisma,
      supabase,
      'u1',
      dto,
      setup,
    );

    // No inviteUserByEmail exists on the double: provider mail is impossible.
    expect(supabase.auth.admin.createUser).toHaveBeenCalledWith({
      email: 'amina@school.ke',
      email_confirm: false,
      user_metadata: {
        full_name: 'Amina Otieno',
        tenant_id: 't1',
        role: 'teacher',
      },
    });
    // The link is issued only after the profile rows are committed.
    expect(prisma.staff.create.mock.invocationCallOrder[0]).toBeLessThan(
      setup.issueAndSend.mock.invocationCallOrder[0],
    );
    expect(setup.issueAndSend).toHaveBeenCalledWith({
      userId: 'new-user',
      email: 'amina@school.ke',
      role: 'teacher',
      recipientName: 'Amina Otieno',
    });
    expect(sent.setup_email_sent).toBe(true);

    setup.issueAndSend.mockResolvedValueOnce('UNDELIVERABLE');
    const unsent = await provisionImportedStaffProfile(
      makePrisma(),
      makeSupabase({ data: { user: { id: 'new-user' } }, error: null }),
      'u1',
      dto,
      setup,
    );
    expect(unsent.setup_email_sent).toBe(false);
  });
});
