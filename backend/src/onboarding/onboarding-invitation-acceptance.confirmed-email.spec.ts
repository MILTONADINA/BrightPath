import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { OnboardingInvitationAcceptanceService } from './onboarding-invitation-acceptance.service';
import { INVITATION_INVALID_MESSAGE } from './invitation-generic-failure.helper';
import { AcceptInvitationDto } from './dto/accept-invitation.dto';

/**
 * AUTH-004 (legacy onboarding path): the token `email` claim is a hint. An
 * account that signed up with the invited address without confirming it must
 * not redeem an addressed invitation; the provider-confirmed address is read
 * in the claim transaction and must equal the invited address.
 */
process.env.ENCRYPTION_KEY = 'onboarding-invitation-test-key';

const INVITED = 'invitee@school.test';
const user = { sub: 'u1', tenant_id: 't1', email: INVITED };
const dto = Object.assign(new AcceptInvitationDto(), {
  invitationToken: 'tok',
});

function world(confirmed: string | null) {
  const confirmedAddressRead = jest.fn(
    (sql: { sql: string; values: unknown[] }) => {
      expect(sql.sql).toMatch(/email_confirmed_at\s+IS\s+NOT\s+NULL/i);
      expect(sql.values).toEqual([user.sub]);
      return Promise.resolve(confirmed === null ? [] : [{ email: confirmed }]);
    },
  );
  const db = {
    user_invitations_v2: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'inv-1',
        tenant_id: 't1',
        school_id: 's1',
        organization_id: null,
        username: 'test.user',
        role: 'org_admin',
        status: 'pending',
        display_name: 'Test',
        email: INVITED,
        invited_by: 'admin-1',
        invitation_token: 'tok',
        expires_at: new Date(Date.now() + 86_400_000),
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: 's1' }) },
    profiles: {
      findUnique: jest.fn().mockResolvedValue(null),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn().mockResolvedValue({}),
    },
    public_users: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
    },
    staff: { create: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
    user_roles: {
      create: jest.fn().mockResolvedValue({}),
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'owner', organization_id: null }]),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    // Only the transaction may answer the provider-confirmation query.
    $queryRaw: jest.fn(() =>
      Promise.reject(new Error('provider read outside transaction')),
    ),
    $transaction: jest.fn((cb: (tx: unknown) => Promise<unknown>) =>
      cb({ ...db, $queryRaw: confirmedAddressRead }),
    ),
  };
  return db;
}

async function run(db: ReturnType<typeof world>) {
  const module = await Test.createTestingModule({
    providers: [
      OnboardingInvitationAcceptanceService,
      { provide: PrismaService, useValue: db },
    ],
  }).compile();
  return module
    .get(OnboardingInvitationAcceptanceService)
    .acceptInvitation(user, dto);
}

describe('AUTH-004 legacy invitation acceptance needs the provider-confirmed address', () => {
  it('refuses an unconfirmed account that carries the invited address, generically, granting nothing', async () => {
    const db = world(null);
    await expect(run(db)).resolves.toEqual({
      success: false,
      error: INVITATION_INVALID_MESSAGE,
    });
    expect(db.user_roles.create).not.toHaveBeenCalled();
    expect(db.profiles.create).not.toHaveBeenCalled();
    expect(db.profiles.updateMany).not.toHaveBeenCalled();
    expect(db.user_invitations_v2.updateMany).not.toHaveBeenCalled();
    expect(db.public_users.create).not.toHaveBeenCalled();
    expect(db.audit_logs.create).not.toHaveBeenCalled();
  });

  it('refuses a confirmed address that is not the invited one', async () => {
    const db = world('someone-else@school.test');
    await expect(run(db)).resolves.toEqual({
      success: false,
      error: INVITATION_INVALID_MESSAGE,
    });
    expect(db.user_roles.create).not.toHaveBeenCalled();
    expect(db.profiles.create).not.toHaveBeenCalled();
    expect(db.profiles.updateMany).not.toHaveBeenCalled();
    expect(db.user_invitations_v2.updateMany).not.toHaveBeenCalled();
    expect(db.public_users.create).not.toHaveBeenCalled();
    expect(db.audit_logs.create).not.toHaveBeenCalled();
  });

  it('accepts when the provider confirmed the invited address (case-insensitive)', async () => {
    const db = world('Invitee@School.test');
    await expect(run(db)).resolves.toEqual({ success: true });
    expect(db.user_roles.create).toHaveBeenCalledTimes(1);
    expect(db.$queryRaw).not.toHaveBeenCalled();
  });
});
