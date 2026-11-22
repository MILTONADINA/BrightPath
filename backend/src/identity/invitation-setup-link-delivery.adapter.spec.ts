import {
  invitationSetupDeliveryBinding,
  invitationSetupUrl,
  setupLinkOrigin,
} from './invitation-setup-link-delivery.adapter';

const ORIGIN = 'https://bp-staging.localhost:18443';
const SETUP_LINK_ID = '11111111-1111-4111-8111-111111111111';
const issue = jest.fn().mockResolvedValue(SETUP_LINK_ID);
const args = {
  invitationId: 'invitation-test',
  tenantId: 'tenant-test',
  contactEmail: ' Invitee@School.Example ',
  token: 'c'.repeat(64),
  expiresAt: new Date('2030-01-01T00:00:00Z'),
};

describe('OWNER-INVITE-001 invitation setup link', () => {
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

  it('emails the single-use setup link through the one mail operation', async () => {
    const sendLink = jest.fn().mockResolvedValue(undefined);
    const binding = invitationSetupDeliveryBinding(
      { sendLink },
      {
        NODE_ENV: 'development',
        BFF_PORTAL_ORIGIN: ORIGIN,
      },
      issue,
    );
    await expect(binding.deliver(args)).resolves.toBe('sent');
    expect(sendLink).toHaveBeenCalledWith({
      issuanceId: SETUP_LINK_ID,
      to: 'Invitee@School.Example',
      purpose: 'SETUP',
      url: `${ORIGIN}/accept#t=${args.token}&purpose=setup`,
    });
  });

  it('a refused send is a failed delivery, never a silent success', async () => {
    const sendLink = jest.fn().mockRejectedValue(new Error('smtp 550'));
    const binding = invitationSetupDeliveryBinding(
      { sendLink },
      {
        NODE_ENV: 'development',
        BFF_PORTAL_ORIGIN: ORIGIN,
      },
      issue,
    );
    await expect(binding.deliver(args)).resolves.toBe('failed');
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
      const sendLink = jest.fn().mockResolvedValue(undefined);
      const binding = invitationSetupDeliveryBinding({ sendLink }, env, issue);
      await expect(binding.deliver(args)).resolves.toBe('failed');
      expect(sendLink).not.toHaveBeenCalled();
    },
  );

  it('refuses delivery when no ACCOUNT_SETUP_LINK issuer is bound (raw invitation token is not a system email source)', async () => {
    const sendLink = jest.fn().mockResolvedValue(undefined);
    const binding = invitationSetupDeliveryBinding({ sendLink }, {
      NODE_ENV: 'development',
      BFF_PORTAL_ORIGIN: ORIGIN,
    });
    await expect(binding.deliver(args)).resolves.toBe('failed');
    expect(sendLink).not.toHaveBeenCalled();
  });

  it('a failed setup-link issuance is a failed delivery and sends nothing', async () => {
    const sendLink = jest.fn().mockResolvedValue(undefined);
    const binding = invitationSetupDeliveryBinding(
      { sendLink },
      { NODE_ENV: 'development', BFF_PORTAL_ORIGIN: ORIGIN },
      jest.fn().mockRejectedValue(new Error('db down')),
    );
    await expect(binding.deliver(args)).resolves.toBe('failed');
    expect(sendLink).not.toHaveBeenCalled();
  });

  it('refuses delivery when no mail operation is bound', async () => {
    const binding = invitationSetupDeliveryBinding(
      null,
      { NODE_ENV: 'development', BFF_PORTAL_ORIGIN: ORIGIN },
      issue,
    );
    expect(Object.keys(binding)).toEqual(['deliver']);
    await expect(binding.deliver(args)).resolves.toBe('failed');
  });
});
