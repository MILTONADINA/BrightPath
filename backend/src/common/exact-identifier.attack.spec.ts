import { ConflictException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { AuthAbuseBudgetService } from '../auth-ceremonies/auth-abuse-budget.service';
import { AuthCeremonyStore } from '../auth-ceremonies/auth-ceremony.store';
import { APPROVED_ENV } from '../auth-ceremonies/auth-ceremonies.fixtures.spec-helper';
import { CEREMONY_CONFIG } from '../auth-ceremonies/ceremony-config.provider';
import { loadCeremonyConfig } from '../auth-ceremonies/ceremony-lifetimes.config';
import { CEREMONY_NOTIFIER } from '../auth-ceremonies/identity-provider.adapter';
import { RecoveryService } from '../auth-ceremonies/recovery.service';
import { ImportGuardianLinkDto } from '../guardians/dto/import-guardian-link.dto';
import { commitGuardianImport } from '../guardians/guardian-import.helper';
import { assertReportCardRecipient } from '../notifications/report-card-email-authz.helper';
import { OnboardingInvitationSetupLinkIssuer } from '../onboarding/onboarding-invitation-setup-link.helper';
import { PrismaService } from '../prisma/prisma.service';
import { resolveSubjectKey } from '../privacy-rights/rights-subject-key.helper';
import { resolveCreateIdentityEmail } from '../users/users-create-identity.helper';
import {
  escapeLikeLiteral,
  exactInsensitive,
  soleMatch,
} from './exact-identifier.helper';
import { recordLockoutEvent } from './session-custody/budget-lockout-event.helper';
import { MemoryThrottlerStorage } from './session-custody/login-chain.spec-helper';

// AUTH-003 / F2: Prisma compiles `{ equals, mode: 'insensitive' }` to ILIKE, so
// '_' and '%' in a submitted address were wildcards. These tests attack each
// identifier lookup with a wildcard address and assert the SECURE outcome. The
// row double evaluates the where clause the way Postgres does: ILIKE with
// backslash as the escape character.

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function ilike(pattern: string, value: string): boolean {
  let source = '';
  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i];
    if (ch === '\\' && i + 1 < pattern.length) {
      i += 1;
      source += pattern[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    } else if (ch === '%') source += '[\\s\\S]*';
    else if (ch === '_') source += '[\\s\\S]';
    else source += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${source}$`, 'i').test(value);
}

function matches(row: Row, where: Where): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined || key === 'OR') return true;
    const value = row[key];
    if (cond && typeof cond === 'object' && 'equals' in cond) {
      const c = cond as { equals: string; mode?: string };
      return typeof value === 'string' && c.mode === 'insensitive'
        ? ilike(c.equals, value)
        : value === c.equals;
    }
    if (cond && typeof cond === 'object') return true;
    return value === cond;
  });
}

function table(rows: Row[]) {
  const find = (args: { where: Where; take?: number }) =>
    rows.filter((r) => matches(r, args.where)).slice(0, args.take);
  return {
    findMany: async (args: { where: Where; take?: number }) => find(args),
    findFirst: async (args: { where: Where }) => find(args)[0] ?? null,
  };
}

const VICTIM = { id: 'victim', email: 'alice@school.org', tenant_id: 'T1' };
const ATTACKER_ADDRESS = 'al_ce@school.org';
const WILDCARD_ADDRESSES = [ATTACKER_ADDRESS, 'a%@school.org', '%@school.org'];

/** A PrismaService resolved through the Nest container with a row double. */
async function prismaOf(double: object): Promise<PrismaService> {
  const mod = await Test.createTestingModule({
    providers: [{ provide: PrismaService, useValue: double }],
  }).compile();
  return mod.get(PrismaService);
}

async function build<T>(
  provide: new (...a: never[]) => T,
  prisma: object,
  extra: Array<{ provide: unknown; useValue: unknown }>,
): Promise<T> {
  const mod = await Test.createTestingModule({
    providers: [
      provide,
      { provide: PrismaService, useValue: prisma },
      ...extra,
    ],
  }).compile();
  return mod.get(provide);
}

describe('exact identifier helper', () => {
  it('escapes backslash, percent and underscore', () => {
    expect(escapeLikeLiteral('a_b%c\\d')).toBe('a\\_b\\%c\\\\d');
    expect(exactInsensitive('a_b')).toEqual({
      equals: 'a\\_b',
      mode: 'insensitive',
    });
  });
  it.each(['a_b', 'a%b', 'a\\b', 'a\\_%b', '%_\\'])(
    'INV-SEC-101 literal metacharacter corpus preserves only the exact identifier %s',
    (literal) => {
      const rows = [literal, literal.toUpperCase(), 'victim', 'axb', 'ab'];
      const selected = rows.filter((value) =>
        ilike(exactInsensitive(literal).equals, value),
      );
      expect(selected).toEqual(rows.slice(0, 2));
      expect(soleMatch(selected)).toBeNull();
    },
  );
  it('soleMatch refuses zero and two rows', () => {
    expect(soleMatch([])).toBeNull();
    expect(soleMatch([1, 2])).toBeNull();
    expect(soleMatch([1])).toBe(1);
  });
});

describe('INV-SEC-101 lockout tenant attribution', () => {
  it.each([...WILDCARD_ADDRESSES, 'ALICE+different@school.org'])(
    'unknown mailbox %s cannot attribute a victim tenant',
    async (identifier) => {
      const create = jest.fn().mockResolvedValue({ id: 'fact-1' });
      const query = jest.fn(
        async (_sql: TemplateStringsArray, email: string) =>
          ilike(email, VICTIM.email) ? [{ tenant_id: VICTIM.tenant_id }] : [],
      );
      await recordLockoutEvent(
        {
          storage: new MemoryThrottlerStorage(),
          prisma: await prismaOf({
            $queryRaw: query,
            control_plane_audit_facts: { create },
          }),
        },
        {
          routeClass: 'login',
          ceiling: 'pair',
          identifier,
          address: '203.0.113.7',
          windowSeconds: 900,
        },
        {},
      );
      expect(query).toHaveBeenCalledTimes(1);
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            details: expect.objectContaining({ tenant_id: null }),
          }),
        }),
      );
    },
  );
});

describe('F2 recovery lookup (RecoveryService.request)', () => {
  async function recovery(rows: Row[]) {
    const issued: string[] = [];
    const sent: string[] = [];
    const svc = await build(RecoveryService, { public_users: table(rows) }, [
      {
        provide: AuthAbuseBudgetService,
        useValue: { charge: async () => true },
      },
      {
        provide: AuthCeremonyStore,
        useValue: {
          issue: async (i: { subjectUserId: string }) => {
            issued.push(i.subjectUserId);
            return new Date();
          },
          event: async () => undefined,
        },
      },
      { provide: CEREMONY_CONFIG, useValue: loadCeremonyConfig(APPROVED_ENV) },
      {
        provide: CEREMONY_NOTIFIER,
        useValue: {
          send: async (m: { mailbox: string }) => {
            sent.push(m.mailbox);
            return true;
          },
        },
      },
    ]);
    return { svc, issued, sent };
  }
  const ctx = { origin: 'https://portal.example', source: '203.0.113.7' };
  const live = { deleted_at: null, status: 'active' };

  it.each(WILDCARD_ADDRESSES)(
    'a wildcard address %s never selects the victim',
    async (address) => {
      const t = await recovery([{ ...VICTIM, ...live }]);
      await t.svc.request(address, ctx);
      expect(t.issued).toEqual([]);
      expect(t.sent).toEqual([]);
    },
  );

  it('an exact different-case address still recovers', async () => {
    const t = await recovery([{ ...VICTIM, ...live }]);
    await t.svc.request('Alice@School.ORG', ctx);
    expect(t.issued).toEqual(['victim']);
  });

  it('two rows that differ only by case are refused, not picked', async () => {
    const t = await recovery([
      { ...VICTIM, ...live },
      { id: 'other', email: 'ALICE@school.org', tenant_id: 'T1', ...live },
    ]);
    await t.svc.request('alice@school.org', ctx);
    expect(t.issued).toEqual([]);
  });
});

describe('F2 invitation setup-link subject lookup', () => {
  const env = {
    BFF_WEB_SESSION_ENABLED: 'true',
    BFF_CEREMONIES_ENABLED: 'true',
  };
  async function issue(rows: Row[], email: string) {
    const setups: string[] = [];
    const svc = await build(
      OnboardingInvitationSetupLinkIssuer,
      { public_users: table(rows) },
      [
        {
          provide: ConfigService,
          useValue: { get: () => 'https://portal.example' },
        },
        {
          provide: RecoveryService,
          useValue: {
            issueSetup: async (id: string) => {
              setups.push(id);
            },
          },
        },
        {
          provide: AuthCeremonyStore,
          useValue: { event: async () => undefined },
        },
      ],
    );
    const status = await svc.issueForInvitation(
      { tenantId: 'T1', email, actorUserId: 'admin' },
      env,
    );
    return { status, setups };
  }
  const live = { deleted_at: null, status: 'active' };

  it.each(WILDCARD_ADDRESSES)('wildcard %s withholds', async (address) => {
    const r = await issue([{ ...VICTIM, ...live }], address);
    expect(r).toEqual({ status: 'withheld_no_subject', setups: [] });
  });
  it('exact different-case address still issues', async () => {
    const r = await issue([{ ...VICTIM, ...live }], 'ALICE@school.org');
    expect(r).toEqual({ status: 'issued', setups: ['victim'] });
  });
  it('case-only duplicates are refused', async () => {
    const r = await issue(
      [
        { ...VICTIM, ...live },
        { id: 'o', email: 'Alice@school.org', tenant_id: 'T1', ...live },
      ],
      'alice@school.org',
    );
    expect(r).toEqual({ status: 'withheld_no_subject', setups: [] });
  });
});

describe('F2 users create identity invitation check', () => {
  const invitation = {
    id: 'inv',
    email: 'alice@school.org',
    tenant_id: 'T1',
    status: 'pending',
    accepted_at: null,
  };
  function prismaFor(authEmail: string) {
    return {
      auth_users: { findUnique: async () => ({ email: authEmail }) },
      $queryRaw: jest.fn(() => Promise.resolve([{ email: authEmail }])),
      user_invitations_v2: table([invitation]),
    };
  }
  it('a wildcard sign-in address cannot ride the victim invitation', async () => {
    await expect(
      resolveCreateIdentityEmail(
        await prismaOf(prismaFor(ATTACKER_ADDRESS)),
        'T1',
        'u',
        ATTACKER_ADDRESS,
      ),
    ).rejects.toThrow('no pending invitation');
  });
});

describe('F2 privacy rights subject key', () => {
  it('a wildcard claim does not resolve to the victim profile', async () => {
    const reader = await prismaOf({
      students: table([]),
      profiles: table([VICTIM]),
    });
    await expect(
      resolveSubjectKey(reader, 'T1', ATTACKER_ADDRESS),
    ).resolves.toBe(ATTACKER_ADDRESS);
    await expect(
      resolveSubjectKey(reader, 'T1', 'ALICE@school.org'),
    ).resolves.toBe('victim');
  });
});

describe('F2 report-card recipient authorization', () => {
  it('a wildcard recipient is not "a guardian address on file"', async () => {
    const prisma = await prismaOf({
      // No guardian hold exists for this learner.
      $queryRaw: async () => [],
      student_guardians: {
        findFirst: async (args: { where: { guardians: Where } }) =>
          matches({ email: 'alice@school.org' }, args.where.guardians)
            ? { guardians: { id: 'g', user_id: null, email_opt_in: true } }
            : null,
      },
    });
    await expect(
      assertReportCardRecipient(
        prisma,
        'T1',
        { id: 's', guardian_email: null },
        ATTACKER_ADDRESS,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('F2 guardian import identity resolution', () => {
  function harness(guardians: Row[]) {
    const roles: Row[] = [];
    let fresh = 0;
    const tx = {
      $executeRaw: async () => 1,
      $queryRaw: async () => [{ id: 'st', organization_id: 'org' }],
      guardians: {
        ...table(guardians),
        update: async () => ({}),
        create: async () => ({ id: 'newg' }),
      },
      profiles: { ...table([]), create: async () => ({}) },
      public_users: { ...table([]), create: async () => ({}) },
      user_roles: {
        upsert: async (a: { create: Row }) => {
          roles.push(a.create);
        },
      },
      student_guardians: {
        updateMany: async () => ({}),
        upsert: async () => ({ id: 'link' }),
      },
    };
    const dto = Object.assign(new ImportGuardianLinkDto(), {
      first_name: 'A',
      last_name: 'B',
      relationship: 'mother',
      phone: '1',
    });
    const run = async (email: string) =>
      commitGuardianImport({
        prisma: await prismaOf({
          $transaction: async (fn: (t: typeof tx) => unknown) => fn(tx),
        }),
        dto,
        tenantId: 'T1',
        email,
        student: { id: 'st', organization_id: 'org' },
        onFreshAuth: () => undefined,
        provisionFreshIdentity: async () => {
          fresh += 1;
          return 'fresh-user';
        },
        completeProvisioning: async () => ({
          provisioning_status: 'completed',
          reconciliation_id: 'r',
        }),
      });
    return { run, roles, fresh: () => fresh };
  }

  it('a wildcard address does not adopt the victim guardian identity', async () => {
    const h = harness([
      {
        id: 'g1',
        user_id: 'victim',
        email: 'alice@school.org',
        tenant_id: 'T1',
      },
    ]);
    await h.run(ATTACKER_ADDRESS).catch(() => undefined);
    expect(h.roles.map((r) => r.user_id)).not.toContain('victim');
    expect(h.fresh()).toBe(1);
  });

  it('two unattached guardians differing only by case are refused', async () => {
    const h = harness([
      { id: 'g1', user_id: null, email: 'alice@school.org', tenant_id: 'T1' },
      { id: 'g2', user_id: null, email: 'ALICE@school.org', tenant_id: 'T1' },
    ]);
    await expect(h.run('alice@school.org')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});
