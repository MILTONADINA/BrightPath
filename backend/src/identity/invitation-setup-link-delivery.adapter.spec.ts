import {
  invitationSetupDeliveryBinding,
  invitationSetupUrl,
  setupLinkOrigin,
} from './invitation-setup-link-delivery.adapter';

const ORIGIN = 'https://bp-staging.localhost:18443';
import { PrismaService } from '../prisma/prisma.service';
import { EmailSenderService } from '../communication/email/email-sender.service';
import { ApiReplayEffectBoundaryService } from '../common/api-replay/api-replay-effect-boundary.service';
import {
  digestInvitationContact,
  hashInvitationToken,
} from './identity-invitation-token.helper';
import { resetPurposeKeysForTest } from '../common/purpose-keys.helper';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.MAIL_FROM = 'sender@example.test';
const args = {
  invitationId: '11111111-1111-4111-8111-111111111111',
  tenantId: '22222222-2222-4222-8222-222222222222',
  organizationId: '33333333-3333-4333-8333-333333333333',
  contactEmail: ' Invitee@School.Example ',
  token: 'c'.repeat(64),
  expiresAt: new Date('2030-01-01T00:00:00Z'),
};

function fixture() {
  const row = {
    id: args.invitationId,
    tenant_id: args.tenantId,
    organization_id: args.organizationId,
    issued_by: '44444444-4444-4444-8444-444444444444',
    version: 1,
    state: 'pending',
    expires_at: args.expiresAt,
    token_hash: hashInvitationToken(args.token),
    intended_contact_digest: digestInvitationContact(args.contactEmail),
  };
  const prisma = new PrismaService();
  const find = jest
    .spyOn(prisma.identity_invitations, 'findFirst')
    .mockImplementation(async (query) => {
      const where = query?.where;
      return Object.entries(where ?? {}).every(
        ([key, value]) => key in row && Reflect.get(row, key) === value,
      )
        ? row
        : null;
    });
  const school = jest
    .spyOn(prisma.schools, 'findFirst')
    .mockResolvedValue(null);
  const sendEmail = jest.fn().mockResolvedValue({ success: true });
  const bind = (env = { NODE_ENV: 'development', BFF_PORTAL_ORIGIN: ORIGIN }) =>
    invitationSetupDeliveryBinding({ sendEmail }, prisma, env);
  // The school profile id deliberately differs from its leaf organization id
  // (schools.id is independently generated); only a lookup by the leaf
  // organization within the tenant finds it.
  const SCHOOL_PROFILE_ID = '66666666-6666-4666-8666-666666666666';
  school.mockImplementation((async (query: {
    where?: Record<string, unknown>;
  }) =>
    query?.where?.organization_id === args.organizationId &&
    query?.where?.tenant_id === args.tenantId &&
    !('id' in (query?.where ?? {}))
      ? { id: SCHOOL_PROFILE_ID, organization_id: args.organizationId }
      : null) as never);
  return { prisma, find, school, sendEmail, bind, row };
}

describe('OWNER-INVITE-001 invitation setup link', () => {
  const saved = { ...process.env };
  beforeEach(() => {
    process.env.ENCRYPTION_KEY = 'invitation-delivery-test-key-only';
    resetPurposeKeysForTest();
  });
  afterEach(() => {
    jest.restoreAllMocks();
    process.env = { ...saved };
    resetPurposeKeysForTest();
  });
  it('addresses the portal accept page with the token and purpose in the fragment', () => {
    expect(invitationSetupUrl(ORIGIN, args.token)).toBe(
      `${ORIGIN}/accept#t=${args.token}&purpose=setup`,
    );
  });

  it.each(['https://portal.example.com', 'https://portal.example.com/'])(
    'accepts an https origin without a path: %s',
    (value) => {
      expect(setupLinkOrigin(value)).toBe('https://portal.example.com');
    },
  );

  it.each([
    undefined,
    '',
    'not a url',
    'http://portal.example.com',
    'https://portal.example.com/app',
    'https://portal.example.com/?x=1',
    'ftp://portal.example.com',
  ])('refuses a missing, non-https or path-bearing origin: %j', (value) => {
    expect(setupLinkOrigin(value)).toBeNull();
  });

  it('emails the fragment-only accept URL with persisted tenant, school and inviter', async () => {
    const f = fixture();
    await expect(f.bind().deliver(args)).resolves.toBe('sent');
    expect(f.sendEmail).toHaveBeenCalledWith(
      {
        to: 'Invitee@School.Example',
        subject: 'Your BrightPath invitation',
        text: `Accept your invitation: ${ORIGIN}/accept#t=${args.token}&purpose=setup`,
      },
      {
        scope: {
          tenantId: args.tenantId,
          organizationId: args.organizationId,
          actorId: f.row.issued_by,
        },
        intentId: expect.any(String),
      },
    );
  });

  it('a refused send is a failed delivery, never a silent success', async () => {
    const f = fixture();
    f.sendEmail.mockResolvedValue({ success: false });
    await expect(f.bind().deliver(args)).resolves.toBe('failed');
    f.sendEmail.mockRejectedValue(new Error('smtp 550'));
    await expect(f.bind().deliver(args)).resolves.toBe('failed');
  });

  it.each([
    [{ NODE_ENV: 'development' }],
    [
      {
        NODE_ENV: 'development',
        BFF_PORTAL_ORIGIN: 'http://portal.example.com',
      },
    ],
    [{ NODE_ENV: 'production', BFF_PORTAL_ORIGIN: ORIGIN }],
  ])(
    'refuses delivery without an approved origin or in a restricted runtime %j',
    async (env) => {
      const f = fixture();
      const binding = invitationSetupDeliveryBinding(
        { sendEmail: f.sendEmail },
        f.prisma,
        env,
      );
      await expect(binding.deliver(args)).resolves.toBe('failed');
      expect(f.sendEmail).not.toHaveBeenCalled();
    },
  );

  it('refuses a different tenant than the invitation', async () => {
    const f = fixture();
    await expect(
      f
        .bind()
        .deliver({ ...args, tenantId: '55555555-5555-4555-8555-555555555555' }),
    ).resolves.toBe('failed');
    expect(f.sendEmail).not.toHaveBeenCalled();
  });

  it('refuses tenant-wide scope without inventing a school', async () => {
    const f = fixture();
    await expect(
      f.bind().deliver({ ...args, organizationId: undefined }),
    ).resolves.toBe('failed');
    f.school.mockResolvedValue(null);
    await expect(f.bind().deliver(args)).resolves.toBe('failed');
    expect(f.sendEmail).not.toHaveBeenCalled();
  });

  it.each([
    { organizationId: '55555555-5555-4555-8555-555555555555' },
    { contactEmail: 'other@example.org' },
    { token: 'd'.repeat(64) },
  ])('refuses mismatched persisted delivery facts %j', async (change) => {
    const f = fixture();
    await expect(f.bind().deliver({ ...args, ...change })).resolves.toBe(
      'failed',
    );
    expect(f.sendEmail).not.toHaveBeenCalled();
  });

  it('a failed persisted invitation lookup sends nothing', async () => {
    const f = fixture();
    f.find.mockRejectedValue(new Error('db down'));
    await expect(f.bind().deliver(args)).resolves.toBe('failed');
    expect(f.sendEmail).not.toHaveBeenCalled();
  });

  it('refuses delivery when no mail operation is bound', async () => {
    const f = fixture();
    const binding = invitationSetupDeliveryBinding(null, f.prisma, {
      NODE_ENV: 'development',
      BFF_PORTAL_ORIGIN: ORIGIN,
    });
    expect(Object.keys(binding)).toEqual(['deliver']);
    await expect(binding.deliver(args)).resolves.toBe('failed');
  });

  it('retry of the same invitation generation never sends twice through the tenant boundary', async () => {
    const f = fixture();
    const effects = new ApiReplayEffectBoundaryService(
      f.prisma,
      undefined,
      undefined,
      undefined,
    );
    const intents = new Set<string>();
    Object.defineProperty(f.prisma, '$transaction', {
      configurable: true,
      value: jest.fn(async (callback: (tx: PrismaService) => Promise<string>) =>
        callback(f.prisma),
      ),
    });
    jest
      .spyOn(effects, 'reserve')
      .mockImplementation(async (_tx, _scope, input) => {
        if (intents.has(input.intentId))
          throw Object.assign(new Error('duplicate'), { code: 'P2002' });
        intents.add(input.intentId);
        return input.intentId;
      });
    jest
      .spyOn(f.prisma.api_replay_external_effects, 'findFirst')
      .mockImplementation(async () => ({ id: [...intents][0] }));
    const provider = jest.fn();
    const initiated = new Set<string>();
    jest.spyOn(effects, 'initiate').mockImplementation(async (_scope, id) => {
      if (!initiated.has(id)) {
        initiated.add(id);
        provider();
      }
      return { reference: 'accepted' };
    });
    const sender = new EmailSenderService(f.prisma, effects);
    const binding = invitationSetupDeliveryBinding(sender, f.prisma, {
      NODE_ENV: 'development',
      BFF_PORTAL_ORIGIN: ORIGIN,
    });
    await expect(binding.deliver(args)).resolves.toBe('sent');
    await expect(binding.deliver(args)).resolves.toBe('sent');
    expect(provider).toHaveBeenCalledTimes(1);
    expect(intents.size).toBe(1);
  });
});
