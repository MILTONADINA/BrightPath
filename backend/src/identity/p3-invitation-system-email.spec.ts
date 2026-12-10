import type { identity_invitations } from '@prisma/client';
import { Test } from '@nestjs/testing';
import { EmailModule } from '../communication/email/email.module';
import { INVITATION_POLICY_PORTS_PROVIDER } from './invitation-policy-ports.provider';
import {
  INVITATION_POLICY_PORTS,
  type InvitationPolicyPorts,
} from './identity-invitation.ports';
import { PrismaService } from '../prisma/prisma.service';
import { resetPurposeKeysForTest } from '../common/purpose-keys.helper';
import {
  digestInvitationContact,
  hashInvitationToken,
} from './identity-invitation-token.helper';
import { InvitationSystemEmailDelivery } from './invitation-system-email-delivery.adapter';
import { SystemEmailLinkCustody } from '../communication/email/system-email/system-email-link-custody.helper';
import { AccountSetupLinkResolver } from '../communication/email/system-email/resolvers/account-setup-link.resolver';
import { SystemEmailResolverRegistry } from '../communication/email/system-email/system-email-resolver.registry';
import { wireSystemEmailBoundary } from '../communication/email/system-email/system-email-wiring.helper';
import { boundaryFixture } from '../communication/email/system-email/system-email-boundary.spec-helper';
import { SystemEmailBudgetExceededError } from '../communication/email/system-email/system-email-budget.helper';
import {
  practiceMailAdmission,
  productionMailEnv,
} from '../communication/email/system-email/production-mail.spec-helper';
import { systemEmailFingerprint } from '../communication/email/system-email/system-email-envelope-helper';
import { invitationDeliveryOutcome } from './invitation-delivery-outcome.helper';

const ORIGIN = 'https://portal.example.test';
const ID = '11111111-1111-4111-8111-111111111111';
const TENANT = '33333333-3333-4333-8333-333333333333';
const SCHOOL = '44444444-4444-4444-8444-444444444444';
const INVITER = '55555555-5555-4555-8555-555555555555';
const args = {
  invitationId: ID,
  tenantId: TENANT,
  organizationId: SCHOOL,
  contactEmail: 'invitee@example.test',
  token: 'c'.repeat(64),
  expiresAt: new Date('2031-01-01T00:00:00Z'),
};

function fixture(
  admission: Awaited<ReturnType<typeof practiceMailAdmission>>['admission'],
) {
  const prisma = new PrismaService();
  const custody = new SystemEmailLinkCustody();
  const row: identity_invitations = {
    id: ID,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    issued_by: INVITER,
    token_hash: hashInvitationToken(args.token),
    intended_contact_digest: digestInvitationContact(args.contactEmail),
    state: 'pending',
    purpose: 'staff',
    capability_ceiling_ref: 'ceiling:school_administrator',
    version: 1,
    expires_at: args.expiresAt,
    issue_intent_id: ID,
    request_digest: 'test-only',
    relationship_id: null,
    consumed_at: null,
    consumed_by_subject: null,
    accept_intent_id: null,
    revoked_at: null,
    revoked_by: null,
    revoke_intent_id: null,
    created_at: new Date(),
    updated_at: new Date(),
  };
  const find = jest
    .spyOn(prisma.identity_invitations, 'findFirst')
    .mockImplementation(async (query) => {
      const where = query?.where;
      return where?.id === row.id &&
        where.tenant_id === row.tenant_id &&
        where.organization_id === row.organization_id &&
        where.token_hash === row.token_hash &&
        where.state === row.state &&
        where.purpose === row.purpose &&
        typeof where.expires_at === 'object' &&
        where.expires_at !== null &&
        'gt' in where.expires_at &&
        where.expires_at.gt instanceof Date &&
        row.expires_at > where.expires_at.gt
        ? { ...row }
        : null;
    });
  const school = jest.fn(
    async (input: {
      where: { tenant_id: string; organization_id: string };
      select: { organization_id: true };
    }): Promise<{ organization_id: string } | null> =>
      input.where.tenant_id === TENANT && input.where.organization_id === SCHOOL
        ? { organization_id: SCHOOL }
        : null,
  );
  const db = {
    identity_invitations: prisma.identity_invitations,
    schools: { findFirst: school },
  };
  const resolver = new AccountSetupLinkResolver(
    { db: prisma, custody },
    { db, custody },
  );
  const registry = new SystemEmailResolverRegistry();
  registry.register('ACCOUNT_SETUP_LINK', resolver);
  const f = boundaryFixture('ACCOUNT_SETUP_LINK');
  const recordOutcome = jest.fn(async () => undefined);
  const env = {
    ...productionMailEnv(),
    SYSTEM_EMAIL_TEMPLATE_VERSIONS: 'identity-link-v1',
  };
  const { boundary } = wireSystemEmailBoundary({
    env: () => env,
    registry,
    admission,
    store: {
      reserve: f.reserve,
      casToIndeterminate: f.cas,
      recordProviderReference: f.reference,
      auditDenied: f.auditDenied,
      recordOutcome,
    },
  });
  const adapter = new InvitationSystemEmailDelivery(
    boundary,
    custody,
    admission,
    ORIGIN,
  );
  return {
    adapter,
    custody,
    row,
    find,
    school,
    f,
    recordOutcome,
    resolver,
    boundary,
  };
}

describe('P3 dark invitation system-mail boundary (in-process, no hosted mail)', () => {
  const saved = { ...process.env };
  beforeEach(() => {
    process.env.ENCRYPTION_KEY = 'test-only-invitation-system-mail';
    resetPurposeKeysForTest();
  });
  afterEach(() => {
    jest.restoreAllMocks();
    process.env = { ...saved };
    resetPurposeKeysForTest();
  });

  it('a signed test-only child profile reaches the real transport adapter once; acceptance stays INDETERMINATE', async () => {
    const practice = await practiceMailAdmission();
    const fetch = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        new Response('{"id":"test-reference"}', { status: 200 }),
      );
    try {
      const h = fixture(practice.admission);
      await expect(h.adapter.deliver(args)).resolves.toBe('indeterminate');
      await expect(h.adapter.deliver(args)).resolves.toBe('indeterminate');
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(fetch.mock.calls[0][1]).toMatchObject({
        headers: {
          'Idempotency-Key': `brightpath-email-effect-${h.f.current()?.id}`,
        },
      });
      const body = JSON.parse(String(fetch.mock.calls[0][1]?.body));
      expect(body.to).toEqual([args.contactEmail]);
      expect(body.text).toContain(
        `${ORIGIN}/accept#t=${args.token}&purpose=setup`,
      );
      expect(h.find).toHaveBeenCalledTimes(3);
      expect(h.custody.take(ID)).toBeNull();
      expect(h.f.current()?.state).toBe('INDETERMINATE');
      expect(h.recordOutcome).not.toHaveBeenCalled();
    } finally {
      await practice.close();
    }
  });

  it.each([
    ['setup child absent', ['communication.system_email.resend']],
    ['transport child absent', ['communication.system_email.account_setup']],
    ['both ids absent', []],
  ])(
    '%s: refusal precedes custody, source, reservation and transport',
    async (_name, ids) => {
      const practice = await practiceMailAdmission(ids);
      const fetch = jest
        .spyOn(globalThis, 'fetch')
        .mockRejectedValue(new Error('must not send'));
      try {
        const h = fixture(practice.admission);
        await expect(h.adapter.deliver(args)).resolves.toBe('failed');
        expect(h.custody.take(ID)).toBeNull();
        expect(h.find).not.toHaveBeenCalled();
        expect(h.f.reserve).not.toHaveBeenCalled();
        expect(fetch).not.toHaveBeenCalled();
      } finally {
        await practice.close();
      }
    },
  );

  it('a profile signed by a non-trusted key refuses before the source read', async () => {
    const practice = await practiceMailAdmission();
    try {
      practice.corruptSignature();
      const h = fixture(practice.admission);
      await expect(h.adapter.deliver(args)).resolves.toBe('failed');
      expect(h.find).not.toHaveBeenCalled();
    } finally {
      await practice.close();
    }
  });

  it('the real module binding stays closed without compiled child definitions even with mail configuration', async () => {
    process.env.NODE_ENV = 'production';
    process.env.BFF_PORTAL_ORIGIN = ORIGIN;
    delete process.env.EMAIL_TRANSPORT;
    delete process.env.INVITATION_CAPTURE_ENABLED;
    const moduleRef = await Test.createTestingModule({
      imports: [EmailModule],
      providers: [INVITATION_POLICY_PORTS_PROVIDER],
    }).compile();
    try {
      await moduleRef.init();
      const ports = moduleRef.get<InvitationPolicyPorts>(
        INVITATION_POLICY_PORTS,
      );
      const db = moduleRef.get(PrismaService);
      const find = jest.spyOn(db.identity_invitations, 'findFirst');
      await expect(ports.deliver(args)).resolves.toBe('failed');
      expect(find).not.toHaveBeenCalled();
    } finally {
      await moduleRef.close();
    }
  });

  it('a missing leaf refuses without a reservation', async () => {
    const practice = await practiceMailAdmission();
    try {
      const h = fixture(practice.admission);
      h.school.mockResolvedValue(null);
      await expect(h.adapter.deliver(args)).resolves.toBe('failed');
      expect(h.f.reserve).not.toHaveBeenCalled();
    } finally {
      await practice.close();
    }
  });

  it.each([
    ['foreign tenant', { tenantId: INVITER }],
    ['foreign school', { organizationId: INVITER }],
    ['foreign contact', { contactEmail: 'foreign@example.test' }],
    ['foreign token', { token: 'd'.repeat(64) }],
  ])('%s cannot authorize a source', async (_name, change) => {
    const practice = await practiceMailAdmission();
    try {
      const h = fixture(practice.admission);
      await expect(h.adapter.deliver({ ...args, ...change })).resolves.toBe(
        'failed',
      );
      expect(h.f.reserve).not.toHaveBeenCalled();
    } finally {
      await practice.close();
    }
  });

  it.each(['consumed', 'withdrawn', 'revoked', 'expired', 'guardian'])(
    '%s invitation sends nothing',
    async (state) => {
      const practice = await practiceMailAdmission();
      try {
        const h = fixture(practice.admission);
        if (state === 'expired') h.row.expires_at = new Date(0);
        else if (state === 'guardian') h.row.purpose = 'guardian';
        else h.row.state = state;
        await expect(h.adapter.deliver(args)).resolves.toBe('failed');
        expect(h.f.reserve).not.toHaveBeenCalled();
        expect(h.custody.take(ID)).toBeNull();
      } finally {
        await practice.close();
      }
    },
  );

  it('budget exhaustion is a refusal, never a send or an unknown effect', async () => {
    const practice = await practiceMailAdmission();
    const fetch = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('must not send'));
    try {
      const h = fixture(practice.admission);
      h.f.reserve.mockRejectedValueOnce(new SystemEmailBudgetExceededError());
      await expect(h.adapter.deliver(args)).resolves.toBe('failed');
      expect(h.f.auditDenied).toHaveBeenCalledWith(
        expect.objectContaining({ reason: 'BUDGET_EXCEEDED' }),
      );
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      await practice.close();
    }
  });

  it('provenance changes between reservation and initiation deny before CAS', async () => {
    const practice = await practiceMailAdmission();
    const fetch = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('must not send'));
    try {
      const h = fixture(practice.admission);
      h.f.reserve.mockImplementationOnce(async (request) => {
        h.row.issued_by = SCHOOL;
        return { ...(await h.f.reserve(request)) };
      });
      await expect(h.adapter.deliver(args)).resolves.toBe('failed');
      expect(h.f.cas).not.toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      await practice.close();
    }
  });

  it('unknown after entering the boundary stays unknown and custody is released', async () => {
    const practice = await practiceMailAdmission();
    try {
      const h = fixture(practice.admission);
      jest.spyOn(h.boundary, 'send').mockRejectedValue(new Error('unknown'));
      await expect(h.adapter.deliver(args)).resolves.toBe('indeterminate');
      expect(h.custody.take(ID)).toBeNull();
    } finally {
      await practice.close();
    }
  });

  it('a competing custody holder cannot overwrite or release the first link', async () => {
    const practice = await practiceMailAdmission();
    try {
      const h = fixture(practice.admission);
      const url = `${ORIGIN}/accept#t=${args.token}&purpose=setup`;
      for (const field of ['tenantId', 'organizationId', 'contactEmail']) {
        expect(() =>
          h.custody.holdInvitation(ID, { ...args, url, [field]: '' }),
        ).toThrow('SYSTEM_EMAIL_CUSTODY_DENIED');
        expect(h.custody.take(ID)).toBeNull();
      }
      h.custody.holdInvitation(ID, { ...args, url });
      await expect(h.adapter.deliver(args)).resolves.toBe('failed');
      expect(h.custody.take(ID)).toBe(url);
      h.custody.release(ID);
      await expect(h.resolver.resolve(h.f.context)).resolves.toBeNull();
    } finally {
      await practice.close();
    }
  });

  it('effect state takes precedence over a success flag', () => {
    expect(
      invitationDeliveryOutcome({
        success: true,
        effectState: 'INDETERMINATE',
      }),
    ).toBe('indeterminate');
    expect(
      invitationDeliveryOutcome({
        success: false,
        effectState: 'INDETERMINATE',
      }),
    ).toBe('indeterminate');
    expect(
      invitationDeliveryOutcome({ success: true, effectState: 'FAILED' }),
    ).toBe('failed');
    expect(
      invitationDeliveryOutcome({ success: true, effectState: 'RESERVED' }),
    ).toBe('failed');
    expect(invitationDeliveryOutcome({ success: true })).toBe('sent');
    expect(invitationDeliveryOutcome({ success: false })).toBe('failed');
  });

  it('invitation authority is part of the reserved fingerprint', () => {
    const f = boundaryFixture('ACCOUNT_SETUP_LINK');
    const resolution = f.resolution();
    const policy = f.policy();
    if (!resolution || !policy) throw new Error('test fixture missing');
    const envelope = {
      to: args.contactEmail,
      from: policy.sender,
      subject: 's',
      html: '',
      text: 't',
    };
    const authority = {
      tenantId: TENANT,
      organizationId: SCHOOL,
      inviterId: INVITER,
    };
    const original = systemEmailFingerprint(
      f.context,
      { ...resolution, invitationAuthority: authority },
      policy,
      envelope,
    );
    for (const key of ['tenantId', 'organizationId', 'inviterId']) {
      expect(
        systemEmailFingerprint(
          f.context,
          { ...resolution, invitationAuthority: { ...authority, [key]: ID } },
          policy,
          envelope,
        ),
      ).not.toBe(original);
    }
  });
});
