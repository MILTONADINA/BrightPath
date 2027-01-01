import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { CeremonyLinkStore } from '../auth/web-ceremonies/ceremony-link.store';
import { RecoveryCeremony } from '../auth/web-ceremonies/recovery-ceremony.helper';
import { DisabledWebCeremonyProvider } from '../auth/web-ceremonies/ceremony-provider.port';
import { GoTrueCeremonyProvider } from '../auth/web-ceremonies/gotrue-ceremony-provider.helper';
import { BffMfaCustody } from '../auth/web-ceremonies/bff-mfa-custody.helper';
import { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import { SetupLinkInvitationDelivery } from '../identity/invitation-setup-link-delivery.adapter';
import * as identityTokens from '../identity/identity-invitation-token.helper';
import * as invitationTokens from '../onboarding/invitation-token.helper';
import { OnboardingService } from '../onboarding/onboarding.service';
import { OnboardingOtpService } from '../onboarding/onboarding-otp.service';
import { deliverReissuedInvitation } from '../onboarding/invitation-reissue-delivery.helper';
import { RedirectAllowlistService } from './security-content/redirect-allowlist.service';
import { assignPrincipalHod } from '../principal/principal-hod-assignment.helper';
import {
  EmailService,
  type EmailOptions,
  type EmailResult,
} from '../communication/email/email.service';
import { EmailSenderService } from '../communication/email/email-sender.service';
import { EmailTemplatesService } from '../communication/email/email-templates.service';
import {
  signupResumeLinkContent,
  signupResumeLinkUrl,
} from '../communication/email/system-email/resolvers/signup-resume-link.template';
import { resetPurposeKeysForTest } from './purpose-keys.helper';
import { EMAILED_LINK_INVENTORY } from './emailed-link-inventory';

const ORIGIN = 'https://portal.example.test';
const USER = '11111111-1111-4111-8111-111111111111';
const LINK = '22222222-2222-4222-8222-222222222222';
const NOW = 1_800_000_000_000;

function fragmentToken(value: string, name: string, token: string) {
  const url = new URL(value);
  expect(url.origin).toBe(ORIGIN);
  expect(url.search).toBe('');
  expect(new URLSearchParams(url.hash.slice(1)).get(name)).toBe(token);
  expect(url.pathname).not.toContain(token);
}

function noSecret(value: string) {
  const url = new URL(value, ORIGIN);
  expect(url.search).toBe('');
  expect(url.hash).toBe('');
  expect(value).not.toMatch(
    /(?:token|code|otp|key|sig|signature|secret|access_token|jwt)=/i,
  );
}

function href(html: string | undefined): string {
  expect(html).toEqual(expect.any(String));
  const matches = [...(html ?? '').matchAll(/href="([^"]+)"/g)];
  expect(matches).toHaveLength(1);
  return matches[0][1].replaceAll('&amp;', '&');
}

async function mailFixture(prisma: object = {}) {
  const sendEmail = jest
    .fn<Promise<EmailResult>, [EmailOptions]>()
    .mockResolvedValue({ success: true });
  const module = await Test.createTestingModule({
    providers: [
      OnboardingService,
      EmailTemplatesService,
      { provide: PrismaService, useValue: prisma },
      { provide: EmailService, useValue: { sendEmail } },
      { provide: EmailSenderService, useValue: { sendEmail } },
      { provide: OnboardingOtpService, useValue: {} },
      {
        provide: ConfigService,
        useValue: new ConfigService({
          FRONTEND_URL: ORIGIN,
          SCHOOL_NAME: 'BrightPath',
        }),
      },
      {
        provide: RedirectAllowlistService,
        useValue: {
          assertRedirectAllowed: jest.fn(async (target: string) => target),
        },
      },
    ],
  }).compile();
  return { module, sendEmail };
}

/** INV-SEC-185: execute every classified builder; the source census lives in scripts/. */
describe('INV-SEC-185 emailed/messaged link behaviour', () => {
  beforeEach(() => {
    process.env.ENCRYPTION_KEY = 'emailed-link-inventory-fixture-root';
    resetPurposeKeysForTest();
  });
  afterEach(() => {
    jest.restoreAllMocks();
    delete process.env.ENCRYPTION_KEY;
    resetPurposeKeysForTest();
  });

  it('keeps executable coverage for every CEREMONY_LINK, INVITATION and NO_SECRET site', () => {
    expect(
      EMAILED_LINK_INVENTORY.filter((entry) => entry.class !== 'FINDING')
        .map((entry) => `${entry.class}:${entry.file}`)
        .sort(),
    ).toEqual(
      [
        'CEREMONY_LINK:auth/web-ceremonies/recovery-ceremony.helper.ts',
        'INVITATION:identity/invitation-setup-link-delivery.adapter.ts',
        'INVITATION:onboarding/onboarding.service.ts',
        'INVITATION:onboarding/invitation-reissue-delivery.helper.ts',
        'INVITATION:onboarding/invitation-email.template.ts',
        'NO_SECRET:auth/web-ceremonies/gotrue-ceremony-provider.helper.ts',
        'NO_SECRET:principal/principal-hod-assignment.helper.ts',
        'NO_SECRET:communication/email/email-templates.service.ts',
      ].sort(),
    );
  });

  it.each(['RECOVERY', 'SETUP'])(
    'delivers the %s token returned by the ceremony-link store, only in the fragment',
    async (purpose) => {
      const db = new PrismaService();
      const links = new CeremonyLinkStore(db, null);
      const token = `ceremony-${purpose}-fixture`;
      const issue = jest
        .spyOn(links, 'issue')
        .mockResolvedValue({ token, linkId: LINK });
      const provider = new DisabledWebCeremonyProvider();
      const delivered = jest
        .spyOn(provider, 'deliverLink')
        .mockResolvedValue(undefined);
      const ceremony = new RecoveryCeremony({
        db,
        links,
        provider,
        sessions: { revokeAll: jest.fn() },
        revokeBearerSessions: jest.fn(),
        revokeProviderSessions: jest.fn(),
        reconcileProviderSessions: jest.fn(),
        signals: { emit: jest.fn() },
        origin: ORIGIN,
        now: () => NOW,
      });
      if (purpose === 'RECOVERY') {
        jest.spyOn(db, '$queryRaw').mockResolvedValue([{ id: USER }]);
        await ceremony.startRecovery('recipient@example.test');
      } else {
        await ceremony.issueSetupLink(USER);
      }
      expect(issue).toHaveBeenCalledWith(
        USER,
        purpose === 'RECOVERY' ? 'PASSWORD_RECOVERY' : 'ACCOUNT_SETUP',
        ORIGIN,
        NOW,
        undefined,
      );
      expect(delivered).toHaveBeenCalledTimes(1);
      const [userId, deliveredPurpose, url, issuanceId] =
        delivered.mock.calls[0];
      expect([userId, deliveredPurpose, issuanceId]).toEqual([
        USER,
        purpose,
        LINK,
      ]);
      fragmentToken(url ?? '', 'token', token);
      expect(new URL(url ?? '').pathname).toBe(
        `/auth/${purpose.toLowerCase()}`,
      );
    },
  );

  it('mails the identity invitation helper token in the fragment after checking its persisted digest', async () => {
    const token = identityTokens.issueInvitationToken();
    const args = {
      invitationId: LINK,
      tenantId: 'tenant',
      organizationId: 'school',
      contactEmail: 'recipient@example.test',
      token,
      expiresAt: new Date(NOW),
    };
    const findFirst = jest.fn().mockResolvedValue({
      id: LINK,
      tenant_id: 'tenant',
      organization_id: 'school',
      issued_by: USER,
      version: 1,
    });
    const f = await mailFixture({
      identity_invitations: { findFirst },
      schools: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: 'school' }),
      },
    });
    try {
      const delivery = new SetupLinkInvitationDelivery(
        { sendEmail: f.sendEmail },
        f.module.get(PrismaService),
        ORIGIN,
      );
      await expect(delivery.deliver(args)).resolves.toBe('sent');
      expect(findFirst).toHaveBeenCalledWith({
        where: {
          id: LINK,
          tenant_id: 'tenant',
          organization_id: 'school',
          state: 'pending',
          token_hash: identityTokens.hashInvitationToken(token),
          intended_contact_digest: identityTokens.digestInvitationContact(
            args.contactEmail,
          ),
          expires_at: args.expiresAt,
        },
      });
      expect(f.sendEmail).toHaveBeenCalledTimes(1);
      const message = f.sendEmail.mock.calls[0][0];
      const url = message.text?.split('Accept your invitation: ')[1] ?? '';
      fragmentToken(url, 't', token);
      expect(
        new URLSearchParams(new URL(url).hash.slice(1)).get('purpose'),
      ).toBe('setup');
      expect(message.to).toBe(args.contactEmail);
    } finally {
      await f.module.close();
    }
  });

  it('creates and mails the onboarding helper token in a fragment and stores only its keyed digest', async () => {
    const token = invitationTokens.issueInvitationToken();
    const issuer = jest
      .spyOn(invitationTokens, 'issueInvitationToken')
      .mockReturnValue(token);
    const create = jest.fn().mockResolvedValue({ id: LINK });
    const f = await mailFixture({
      profiles: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ organization_id: 'school', school_id: null }),
      },
      organizations: {
        findFirst: jest.fn().mockResolvedValue({ id: 'school' }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'owner', organization_id: null }]),
      },
      user_invitations_v2: {
        findFirst: jest.fn().mockResolvedValue(null),
        create,
      },
    });
    try {
      const result = await f.module
        .get(OnboardingService)
        .createInvitation('tenant', USER, {
          email: 'recipient@example.test',
          role: 'org_admin',
        });
      expect(issuer).toHaveBeenCalledTimes(1);
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            invitation_token: invitationTokens.hashInvitationToken(token),
          }),
        }),
      );
      expect(f.sendEmail).toHaveBeenCalledTimes(1);
      const html = f.sendEmail.mock.calls[0][0].html;
      fragmentToken(href(html), 't', token);
      expect(html).toContain(`${ORIGIN}/accept#t=${token}`);
      expect(JSON.stringify(result)).not.toContain(token);
    } finally {
      await f.module.close();
    }
  });

  it('renders and mails a reissued invitation helper token in the fragment', async () => {
    const token = invitationTokens.issueInvitationToken();
    const f = await mailFixture();
    try {
      await expect(
        deliverReissuedInvitation(
          f.module.get(EmailService),
          f.module.get(ConfigService),
          {
            email: 'recipient@example.test',
            username: 'recipient',
            display_name: 'Recipient',
            phone: null,
            department_id: null,
            class_id: null,
          },
          'org_admin',
          token,
          { assertRedirectAllowed: () => Promise.resolve('admitted') },
        ),
      ).resolves.toBe(true);
      expect(f.sendEmail).toHaveBeenCalledTimes(1);
      fragmentToken(href(f.sendEmail.mock.calls[0][0].html), 't', token);
    } finally {
      await f.module.close();
    }
  });

  it('a NO_SECRET welcome message carries only the public login URL, no token, code, key or signature', async () => {
    const secrets = {
      token: 'fixture-token-canary',
      code: 'fixture-code-canary',
      key: 'fixture-key-canary',
      signature: 'fixture-signature-canary',
    };
    const f = await mailFixture();
    try {
      await expect(
        f.module.get(EmailTemplatesService).sendTemplateEmail(
          'recipient@example.test',
          'welcome',
          {
            name: 'Recipient',
            schoolName: 'BrightPath',
            loginUrl: `${ORIGIN}/login`,
            ...secrets,
          },
          'Welcome',
        ),
      ).resolves.toEqual({ success: true });
      expect(f.sendEmail).toHaveBeenCalledTimes(1);
      const message = f.sendEmail.mock.calls[0][0];
      expect(href(message.html)).toBe(`${ORIGIN}/login`);
      noSecret(href(message.html));
      expect(message.html).not.toMatch(
        /(?:token|code|otp|key|sig|signature|secret|access_token|jwt)=/i,
      );
      for (const secret of Object.values(secrets))
        expect(JSON.stringify(message)).not.toContain(secret);
    } finally {
      await f.module.close();
    }
  });

  it('the NO_SECRET provider admin URL carries no credential and is never sent as a message link', async () => {
    const db = new PrismaService();
    const crypto = new BffSessionCrypto('fixture', [
      {
        id: 'fixture',
        handleKey: Buffer.alloc(32, 1),
        encryptionKey: Buffer.alloc(32, 2),
      },
    ]);
    const custody = new BffMfaCustody(db, crypto, []);
    const transport = jest
      .fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>()
      .mockResolvedValue(
        new Response(JSON.stringify({ email: 'recipient@example.test' })),
      );
    const sendLink = jest.fn().mockResolvedValue(undefined);
    const provider = new GoTrueCeremonyProvider(
      'https://identity.example.test',
      'fixture-anon',
      custody,
      { validateProviderAccessToken: jest.fn() },
      { serviceRoleKey: 'fixture-admin', mail: { sendLink } },
      transport,
    );
    const link = `${ORIGIN}/auth/setup#token=ceremony-fixture`;
    await provider.deliverLink(USER, 'SETUP', link, LINK);
    expect(transport).toHaveBeenCalledTimes(1);
    const adminUrl = String(transport.mock.calls[0][0]);
    expect(adminUrl).toBe(
      `https://identity.example.test/auth/v1/admin/users/${USER}`,
    );
    noSecret(adminUrl);
    expect(adminUrl).not.toContain('fixture-admin');
    expect(sendLink).toHaveBeenCalledWith({
      to: 'recipient@example.test',
      purpose: 'SETUP',
      url: link,
      issuanceId: LINK,
    });
    expect(JSON.stringify(sendLink.mock.calls)).not.toContain(adminUrl);
    expect(JSON.stringify(sendLink.mock.calls)).not.toContain('fixture-admin');
  });

  it('a NO_SECRET HOD notification has a fixed page link and no secret in its message', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'notification' });
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([
          {
            id: 'department',
            name: 'Science',
            organization_id: 'school',
            school_id: null,
            head_of_department_id: null,
          },
        ])
        .mockResolvedValueOnce([{ id: 'staff', user_id: USER }]),
      user_roles: { findFirst: jest.fn().mockResolvedValue({ id: 'role' }) },
      hod_assignments: {
        findFirst: jest.fn().mockResolvedValue(null),
        upsert: jest
          .fn()
          .mockResolvedValue({ id: 'assignment', user_id: USER }),
      },
      departments: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit' }) },
      notifications: { create },
    };
    const f = await mailFixture({
      $transaction: async (work: (client: typeof tx) => Promise<unknown>) =>
        work(tx),
    });
    try {
      await expect(
        assignPrincipalHod(f.module.get(PrismaService), {
          tenantId: 'tenant',
          departmentId: 'department',
          userId: USER,
          actorUserId: 'actor',
          actorScope: { tenantWide: false, organizationIds: ['school'] },
          localDate: '2026-12-09',
        }),
      ).resolves.toMatchObject({ id: 'assignment' });
      expect(create).toHaveBeenCalledTimes(1);
      expect(create).toHaveBeenCalledWith({
        data: {
          tenant_id: 'tenant',
          recipient_id: USER,
          subject: 'Head of Department assignment',
          body: 'You have been assigned as Head of Science.',
          type: 'hod_assignment',
          channel: 'in_app',
          status: 'pending',
          link_url: '/hod',
          metadata: { department_id: 'department' },
        },
      });
      const message: { data: { link_url: string; body: string } } =
        create.mock.calls[0][0];
      noSecret(message.data.link_url);
      expect(message.data.body).not.toMatch(
        /(?:token|code|otp|key|sig|signature|secret|jwt)=/i,
      );
    } finally {
      await f.module.close();
    }
  });

  it('executes the signup message builder and preserves its unsafe-link finding after HTML escaping', () => {
    const url = signupResumeLinkUrl(
      'https://portal.example.test/resume-signup',
      'synthetic-token&other=value',
      'recipient+fixture@example.test',
    );
    const parsed = new URL(url);
    expect(parsed.searchParams.get('token')).toBe(
      'synthetic-token&other=value',
    );
    expect(parsed.searchParams.get('email')).toBe(
      'recipient+fixture@example.test',
    );
    expect(parsed.searchParams.has('other')).toBe(false);
    const message = signupResumeLinkContent('<recipient>', url);
    expect(message.html).toContain('Hello &lt;recipient&gt;');
    expect(message.html).toContain(url.replaceAll('&', '&amp;'));
    expect(message.text).toContain(url);
    expect(
      EMAILED_LINK_INVENTORY.filter((entry) =>
        entry.file.endsWith('/signup-resume-link.template.ts'),
      ).map((entry) => entry.class),
    ).toEqual(['FINDING', 'FINDING']);
  });
});
