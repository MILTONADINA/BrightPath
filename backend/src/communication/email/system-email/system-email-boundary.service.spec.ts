import { SystemEmailBoundaryService } from './system-email-boundary.service';
import { SystemEmailBudgetExceededError } from './system-email-budget.helper';
import { SystemEmailResolverRegistry } from './system-email-resolver.registry';
import { SYSTEM_EMAIL_PURPOSES } from './system-email-issuance.types';
import type {
  SystemEmailContext,
  SystemEmailResolution,
} from './system-email-boundary.types';
import {
  boundaryFixture,
  issuanceId,
} from './system-email-boundary.spec-helper';

const originalEnv = { ...process.env };
beforeEach(() => {
  process.env.NODE_ENV = 'production';
});
afterEach(() => {
  process.env = { ...originalEnv };
});

describe('System email production boundary', () => {
  it.each(SYSTEM_EMAIL_PURPOSES)(
    'reserves and reloads %s before one CAS-winner initiation',
    async (purpose) => {
      const f = boundaryFixture(purpose);
      const result = await f.boundary.send(f.context);
      expect(result).toMatchObject({
        success: true,
        effectState: 'INDETERMINATE',
        messageId: 'provider-ref',
      });
      expect(f.events).toEqual([
        'resolve',
        'reserve',
        'resolve',
        'cas',
        'provider',
        'reference',
      ]);
      expect(f.initiate).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'identity@example.test',
          from: 'identity@brightpath.test',
        }),
        result.effectId,
      );
      expect(f.reserve).toHaveBeenCalledWith({
        purpose,
        sourceId: issuanceId,
        generation: 1,
        fingerprint: expect.stringMatching(/^[0-9a-f]{64}$/),
        budget: {
          recipientKey: expect.stringMatching(/^[0-9a-f]{64}$/),
          ceiling: 5,
          windowSeconds: 3600,
        },
      });
      expect(f.current()?.state).toBe('INDETERMINATE');
      await f.boundary.send(f.context);
      expect(f.initiate).toHaveBeenCalledTimes(1);
    },
  );

  it('rejects unknown purpose before resolver lookup (purpose validation mutation proof)', async () => {
    const f = boundaryFixture();
    const lookup = jest
      .spyOn(f.registry, 'get')
      .mockReturnValue({ resolve: f.resolve });
    await expect(
      f.boundary.send({
        ...f.context,
        purpose: 'GENERAL_SYSTEM',
      } as SystemEmailContext),
    ).resolves.toMatchObject({ success: false });
    expect(lookup).not.toHaveBeenCalled();
    expect(f.initiate).not.toHaveBeenCalled();
  });

  it.each(SYSTEM_EMAIL_PURPOSES)(
    'refuses unregistered resolver %s',
    async (purpose) => {
      const f = boundaryFixture();
      const boundary = new SystemEmailBoundaryService(
        {
          reserve: f.reserve,
          casToIndeterminate: f.cas,
          recordProviderReference: f.reference,
        },
        new SystemEmailResolverRegistry(),
        f.policy,
      );
      await expect(
        boundary.send({ ...f.context, purpose }),
      ).resolves.toMatchObject({ success: false });
      expect(f.reserve).not.toHaveBeenCalled();
      expect(f.initiate).not.toHaveBeenCalled();
    },
  );

  it.each([
    { issuanceId: 'bad-id' },
    { kind: 'tenant' },
    { scope: { tenantId: issuanceId } },
    { actorId: issuanceId },
    { recipient: 'forged@example.test' },
    { provider: 'forged' },
    { from: 'forged@example.test' },
    { html: 'forged' },
  ])('rejects malformed or forged system context %j', async (change) => {
    const f = boundaryFixture();
    await expect(
      f.boundary.send({ ...f.context, ...change } as SystemEmailContext),
    ).resolves.toMatchObject({ success: false });
    expect(f.resolve).not.toHaveBeenCalled();
    expect(f.initiate).not.toHaveBeenCalled();
  });

  it.each<Partial<SystemEmailResolution>>([
    { admitted: false },
    { expiresAt: new Date(0) },
    { expiresAt: new Date('invalid') },
    { purpose: 'ACCOUNT_SETUP_LINK' },
    { issuanceId: '22222222-2222-4222-8222-222222222222' },
    { recipient: 'a@example.test,b@example.test' },
    { sourceId: '' },
    { generation: -1 },
    { origin: 'http://portal.example.test' },
    { origin: 'https://evil.test' },
    { origin: 'https://portal.example.test/redirect' },
    { templateVersion: 'unapproved' },
    { html: '<a href="https://evil.test/secret">Click</a>' },
    { subject: 'header\r\ninjection' },
    { html: 'x'.repeat(5000) },
  ])(
    'refuses invalid source/envelope %j with zero provider calls',
    async (change) => {
      const f = boundaryFixture();
      f.change(change);
      await expect(f.boundary.send(f.context)).resolves.toMatchObject({
        success: false,
      });
      expect(f.reserve).not.toHaveBeenCalled();
      expect(f.initiate).not.toHaveBeenCalled();
    },
  );

  it('refuses a nonexistent source and absent admission configuration', async () => {
    const f = boundaryFixture();
    f.missing();
    await expect(f.boundary.send(f.context)).resolves.toMatchObject({
      success: false,
    });
    expect(f.initiate).not.toHaveBeenCalled();
    const g = boundaryFixture();
    g.unconfigure();
    await expect(g.boundary.send(g.context)).resolves.toMatchObject({
      success: false,
    });
    expect(g.initiate).not.toHaveBeenCalled();
  });

  it.each([
    'recipient',
    'html',
    'text',
    'subject',
    'origin',
    'templateVersion',
    'sourceId',
    'generation',
    'purpose',
    'admitted',
    'expiresAt',
  ] as const)(
    'reload rejects changed/revoked/consumed source field %s',
    async (field) => {
      const f = boundaryFixture();
      const changes: SystemEmailResolution = {
        ...f.resolution()!,
        recipient: 'new@example.test',
        html: 'new',
        text: 'new',
        subject: 'new',
        origin: 'https://new.example.test',
        templateVersion: 'v2',
        sourceId: '33333333-3333-4333-8333-333333333333',
        generation: 2,
        purpose: 'ACCOUNT_SETUP_LINK',
        admitted: false,
        expiresAt: new Date(0),
      };
      f.resolve.mockImplementationOnce(async () => {
        const first = f.resolution();
        f.change({ [field]: changes[field] });
        return first;
      });
      await expect(f.boundary.send(f.context)).resolves.toMatchObject({
        success: false,
      });
      expect(f.cas).not.toHaveBeenCalled();
      expect(f.initiate).not.toHaveBeenCalled();
      expect(f.auditDenied).toHaveBeenCalledWith({
        purpose: f.context.purpose,
        reason: 'RECHECK_MISMATCH',
        recipientKey: expect.stringMatching(/^[0-9a-f]{64}$/),
      });
    },
  );

  it.each([
    'sender',
    'providerAccount',
    'namespace',
    'enabled',
    'fingerprintKey',
  ] as const)(
    'rechecks platform configuration %s after reservation',
    async (field) => {
      const f = boundaryFixture();
      f.resolve
        .mockImplementationOnce(async () => {
          const first = f.resolution();
          return first;
        })
        .mockImplementationOnce(async () => {
          const changes = {
            sender: 'other@brightpath.test',
            providerAccount: 'other',
            namespace: 'other',
            enabled: false,
            fingerprintKey: Buffer.alloc(32, 2),
          };
          f.configure({ [field]: changes[field] });
          return f.resolution();
        });
      await expect(f.boundary.send(f.context)).resolves.toMatchObject({
        success: false,
      });
      expect(f.cas).not.toHaveBeenCalled();
      expect(f.initiate).not.toHaveBeenCalled();
    },
  );

  it('kill switch leaves the store status-only reconciliation capability independent', async () => {
    const f = boundaryFixture();
    f.configure({ enabled: false });
    await expect(f.boundary.send(f.context)).resolves.toMatchObject({
      success: false,
    });
    expect(f.initiate).not.toHaveBeenCalled();
    // No recordOutcome capability is exposed by the initiating boundary.
    expect('recordOutcome' in f.boundary).toBe(false);
  });

  it.each([
    { to: 'forged@example.test' },
    { from: 'forged@example.test' },
    { subject: 'forged' },
    { html: 'forged' },
    { text: 'forged' },
    { to: ['identity@example.test'] },
    { cc: 'copy@example.test' },
    { bcc: 'copy@example.test' },
    { replyTo: 'copy@example.test' },
    { attachments: [] },
    { template: 'general' },
    { context: { actorId: issuanceId } },
  ])(
    'compatibility input cannot change or extend the envelope %j',
    async (change) => {
      const f = boundaryFixture();
      const source = f.resolution()!;
      await expect(
        f.boundary.send(f.context, {
          to: source.recipient,
          subject: source.subject,
          html: source.html,
          text: source.text,
          ...change,
        }),
      ).resolves.toMatchObject({ success: false });
      expect(f.reserve).not.toHaveBeenCalled();
      expect(f.initiate).not.toHaveBeenCalled();
    },
  );

  it('accepts only an exact compatibility envelope', async () => {
    const f = boundaryFixture();
    const source = f.resolution()!;
    await expect(
      f.boundary.send(f.context, {
        to: source.recipient,
        subject: source.subject,
        html: source.html,
        text: source.text,
        from: f.policy()!.sender,
      }),
    ).resolves.toMatchObject({ success: true });
    expect(f.initiate).toHaveBeenCalledTimes(1);
  });

  it('denies an over-ceiling reservation with zero provider calls and a keyed audit', async () => {
    const f = boundaryFixture();
    f.reserve.mockRejectedValueOnce(new SystemEmailBudgetExceededError());
    await expect(f.boundary.send(f.context)).resolves.toMatchObject({
      success: false,
    });
    expect(f.cas).not.toHaveBeenCalled();
    expect(f.initiate).not.toHaveBeenCalled();
    expect(f.auditDenied).toHaveBeenCalledWith({
      purpose: f.context.purpose,
      reason: 'BUDGET_EXCEEDED',
      recipientKey: expect.stringMatching(/^[0-9a-f]{64}$/),
    });
    expect(JSON.stringify(f.auditDenied.mock.calls)).not.toContain(
      'identity@example.test',
    );
  });

  it('rejects changed content on a transport replay', async () => {
    const f = boundaryFixture();
    await f.boundary.send(f.context);
    f.change({ text: 'different secret' });
    await expect(f.boundary.send(f.context)).resolves.toMatchObject({
      success: false,
    });
    expect(f.initiate).toHaveBeenCalledTimes(1);
  });
});
