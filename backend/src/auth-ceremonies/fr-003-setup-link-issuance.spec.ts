import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../prisma/prisma.service';
import type { AuthAbuseBudgetService } from './auth-abuse-budget.service';
import {
  APPROVED_ENV,
  MemoryBudgets,
  MemoryCeremonyStore,
  prismaDouble,
} from './auth-ceremonies.fixtures.spec-helper';
import { keyedHash } from './ceremony-hash.helper';
import { loadCeremonyConfig } from './ceremony-lifetimes.config';
import type {
  CeremonyMessage,
  CeremonyNotifier,
} from './identity-provider.adapter';
import { RecoveryService } from './recovery.service';
import {
  configuredPortalOrigin,
  OnboardingInvitationSetupLinkIssuer,
} from '../onboarding/onboarding-invitation-setup-link.helper';

// FR-003 (BP-IDENTITY-RECOVERY-001) / US-05.3 / FR-011: an invitation issue or
// reissue hands the invited subject one single-use, origin-bound setup link
// through RecoveryService.issueSetup; the browser never creates a provider
// password. A disabled ceremony, missing configuration or unknown subject
// sends no link and records one redacted event.

const ON = { BFF_WEB_SESSION_ENABLED: 'true', BFF_CEREMONIES_ENABLED: 'true' };
const PORTAL = 'https://portal.example';
const TENANT = '00000000-0000-4000-8000-0000000000aa';
const ACTOR = '00000000-0000-4000-8000-0000000000bb';
const SUBJECT = '00000000-0000-4000-8000-000000000001';
const MAILBOX = 'Invitee.Canary@School.example';

interface Options {
  subject?: boolean;
  frontendUrl?: string | undefined;
  ceremonyEnv?: Record<string, string>;
  recovery?: boolean;
}

function build(opts: Options = {}) {
  const store = new MemoryCeremonyStore();
  const budgets = new MemoryBudgets();
  const sent: CeremonyMessage[] = [];
  const notifier: CeremonyNotifier = {
    send: async (m) => {
      sent.push(m);
      return true;
    },
  };
  const lookups: unknown[] = [];
  const { db } = prismaDouble({
    public_users: {
      findFirst: async (args: unknown) => {
        lookups.push(args);
        return opts.subject === false ? null : { id: SUBJECT };
      },
    },
  });
  const prisma = db as unknown as PrismaService;
  const configResult = loadCeremonyConfig(opts.ceremonyEnv ?? APPROVED_ENV);
  const recovery = new RecoveryService(
    prisma,
    budgets as unknown as AuthAbuseBudgetService,
    store.asStore(),
    configResult,
    notifier,
  );
  const frontendUrl = 'frontendUrl' in opts ? opts.frontendUrl : PORTAL;
  const config = {
    get: (k: string) => (k === 'FRONTEND_URL' ? frontendUrl : undefined),
  };
  const issuer = new OnboardingInvitationSetupLinkIssuer(
    prisma,
    config as unknown as ConfigService,
    opts.recovery === false ? undefined : recovery,
    store.asStore(),
  );
  return { issuer, store, budgets, sent, lookups };
}

const invitation = { tenantId: TENANT, email: MAILBOX, actorUserId: ACTOR };
const flush = () => new Promise((r) => setImmediate(r));

describe('FR-003 setup link issuance from invitations', () => {
  let logs: string[];
  beforeEach(() => {
    logs = [];
    for (const level of ['log', 'warn', 'error', 'debug', 'verbose'] as const) {
      jest
        .spyOn(Logger.prototype, level)
        .mockImplementation((...args: unknown[]) => {
          logs.push(args.map(String).join(' '));
        });
    }
  });
  afterEach(() => jest.restoreAllMocks());

  it('an invitation issues exactly one setup link bound to the portal origin', async () => {
    const t = build();
    await expect(t.issuer.issueForInvitation(invitation, ON)).resolves.toBe(
      'issued',
    );
    await flush();
    expect(t.store.rows).toHaveLength(1);
    expect(t.store.rows[0]).toMatchObject({
      purpose: 'setup',
      subject_user_id: SUBJECT,
      origin: PORTAL,
      outcome: 'pending',
    });
    expect(t.sent).toHaveLength(1);
    expect(t.sent[0].purpose).toBe('setup');
    expect(t.sent[0].mailbox).toBe(MAILBOX.toLowerCase());
    expect(t.store.events.map((e) => e.kind)).toEqual(['setup.issued']);
  });

  it('uses the configured setup lifetime (259200 s), not a code default', async () => {
    const t = build();
    await t.issuer.issueForInvitation(invitation, ON);
    expect(t.store.rows[0].expires - t.store.now).toBe(259200 * 1000);
  });

  it('a reissue supersedes the earlier link so only one stays redeemable', async () => {
    const t = build();
    await t.issuer.issueForInvitation(invitation, ON);
    await t.issuer.issueForInvitation(invitation, ON);
    const pending = t.store.rows.filter((r) => r.outcome === 'pending');
    expect(pending).toHaveLength(1);
    expect(t.store.rows[0].outcome).toBe('superseded');
  });

  it('predicates the subject lookup on the invitation tenant (or a tenantless subject)', async () => {
    const t = build();
    await t.issuer.issueForInvitation(invitation, ON);
    expect(t.lookups[0]).toMatchObject({
      where: {
        deleted_at: null,
        status: 'active',
        OR: [{ tenant_id: TENANT }, { tenant_id: null }],
      },
    });
  });

  it.each([
    ['flags off', {}],
    ['web session only', { BFF_WEB_SESSION_ENABLED: 'true' }],
    ['ceremonies only', { BFF_CEREMONIES_ENABLED: 'true' }],
    ['typo', { ...ON, BFF_CEREMONIES_ENABLED: 'TRUE' }],
  ])(
    'a disabled flag (%s) issues no link and records an event',
    async (_n, env) => {
      const t = build();
      await expect(t.issuer.issueForInvitation(invitation, env)).resolves.toBe(
        'withheld_disabled',
      );
      await flush();
      expect(t.store.rows).toHaveLength(0);
      expect(t.sent).toHaveLength(0);
      expect(t.lookups).toHaveLength(0);
      expect(t.store.events.map((e) => e.kind)).toEqual([
        'setup.withheld_disabled',
      ]);
    },
  );

  it('missing ceremony wiring is fail-closed', async () => {
    const t = build({ recovery: false });
    await expect(t.issuer.issueForInvitation(invitation, ON)).resolves.toBe(
      'withheld_disabled',
    );
    expect(t.sent).toHaveLength(0);
  });

  it('missing ceremony configuration issues no link', async () => {
    const t = build({ ceremonyEnv: {} });
    await expect(t.issuer.issueForInvitation(invitation, ON)).resolves.toBe(
      'withheld_unavailable',
    );
    expect(t.store.rows).toHaveLength(0);
    expect(t.sent).toHaveLength(0);
    expect(t.store.events.map((e) => e.kind)).toEqual([
      'setup.withheld_unavailable',
    ]);
  });

  it.each([[undefined], [''], ['not a url'], ['javascript:alert(1)']])(
    'a missing or malformed portal origin (%p) issues no link',
    async (frontendUrl) => {
      const t = build({ frontendUrl });
      await expect(t.issuer.issueForInvitation(invitation, ON)).resolves.toBe(
        'withheld_config',
      );
      expect(t.sent).toHaveLength(0);
      expect(t.store.events.map((e) => e.kind)).toEqual([
        'setup.withheld_config',
      ]);
    },
  );

  it('an invitee without a live provider subject gets no link (no provider user is created)', async () => {
    const t = build({ subject: false });
    await expect(t.issuer.issueForInvitation(invitation, ON)).resolves.toBe(
      'withheld_no_subject',
    );
    expect(t.store.rows).toHaveLength(0);
    expect(t.sent).toHaveLength(0);
  });

  it('charges the setup issuance budgets and withholds once the account budget is spent', async () => {
    const t = build();
    const results: string[] = [];
    for (let i = 0; i < 4; i += 1) {
      results.push(await t.issuer.issueForInvitation(invitation, ON));
    }
    expect(results).toEqual(['issued', 'issued', 'issued', 'withheld_budget']);
    const keys = [...t.budgets.counts.keys()];
    expect(keys).toContain(`setup:account|${MAILBOX.toLowerCase()}`);
    expect(keys).toContain(`setup:source|inviter:${ACTOR}`);
    expect(keys).toContain('setup:global|');
    expect(t.budgets.counts.get(`setup:account|${MAILBOX.toLowerCase()}`)).toBe(
      4,
    );
    expect(t.store.events.map((e) => e.kind)).toContain(
      'setup.withheld_budget',
    );
  });

  it('stores only a keyed hash and never logs or records the mailbox or token', async () => {
    const t = build();
    await t.issuer.issueForInvitation(invitation, ON);
    await t.issuer.issueForInvitation(
      { ...invitation, email: 'x@y.example' },
      {},
    );
    await flush();
    const token = t.sent[0].token;
    const config = loadCeremonyConfig(APPROVED_ENV);
    if (!config.ok) throw new Error('fixture config invalid');
    expect(t.store.rows[0].token_hash).toBe(
      keyedHash(config.config.hashKey, 'ceremony:setup', token),
    );
    expect(t.store.rows[0].token_hash).not.toContain(token);
    const recorded = JSON.stringify({
      events: t.store.events,
      rows: t.store.rows,
      logs,
    });
    for (const secret of [
      token,
      MAILBOX,
      MAILBOX.toLowerCase(),
      'x@y.example',
    ]) {
      expect(recorded).not.toContain(secret);
    }
  });

  it('configuredPortalOrigin keeps only the exact origin', () => {
    expect(configuredPortalOrigin('https://portal.example/path?q=1')).toBe(
      PORTAL,
    );
    expect(configuredPortalOrigin('ftp://portal.example')).toBeNull();
  });
});
