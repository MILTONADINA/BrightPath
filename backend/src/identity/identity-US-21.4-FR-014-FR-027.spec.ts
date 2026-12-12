import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode, ERROR_STATUS_MAP } from '../common/errors/error-codes';
import * as gate from './identity-requirement-gate';
import { IdentityContactChangeService } from './identity-contact-change.service';
import {
  ContactChangeGate,
  ContactChangeOperatorGate,
} from './identity-contact-change.guard';
import {
  createSandboxContactChangePorts,
  type SandboxContactChangePorts,
} from './identity-contact-change.ports';

/**
 * US-21.4 / FR-014 (BP-ACCOUNT-CONTACT-001) / FR-027 contact-change ceremony.
 *
 * 1. Default build: the release gate denies every route and service method
 *    before any read (FIRST_SCHOOL_PORTAL_V1: revoke-and-reinvite).
 * 2. With the requirement admitted IN THIS TEST ONLY (the gate is spied, the
 *    production admitted set stays empty): happy path, lost-response retry,
 *    intent reuse, recycled contact, verification budget, other-session
 *    revocation, a notice without the new value, and operator-assisted
 *    recovery of a lost old channel.
 */
jest.mock('./identity-requirement-gate', () => {
  const actual = jest.requireActual('./identity-requirement-gate');
  return {
    ...actual,
    assertRequirementAdmitted: jest.fn(actual.assertRequirementAdmitted),
  };
});
const assertGate = gate.assertRequirementAdmitted as jest.MockedFunction<
  typeof gate.assertRequirementAdmitted
>;
const realGate = jest.requireActual('./identity-requirement-gate')
  .assertRequirementAdmitted as typeof gate.assertRequirementAdmitted;

const ENV = {
  ENCRYPTION_KEY: 'test-only-key',
  BFF_INVITATION_EXPIRY_SECONDS: String(72 * 3600),
  BFF_SETUP_LINK_SECONDS: String(72 * 3600),
  BFF_CEREMONY_ISSUE_LIMIT: '3',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: String(3600),
  BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: '3',
  BFF_VERIFICATION_WINDOW_SECONDS: String(15 * 60),
};
const TENANT = '11111111-1111-4111-8111-111111111111';
const ME = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';
const ADMIN_A = '44444444-4444-4444-8444-444444444444';
const ADMIN_B = '55555555-5555-4555-8555-555555555555';
const intent = (n: number) =>
  `66666666-6666-4666-8666-${String(n).padStart(12, '0')}`;
const NEW_EMAIL = 'new.owner@example.test';

type Row = Record<string, any>;

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([k, cond]) => {
    const v = row[k];
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      if ('in' in cond) return cond.in.includes(v);
      if ('gte' in cond) return v.getTime() >= cond.gte.getTime();
      if ('not' in cond) return v !== cond.not;
      if ('lt' in cond) return v < cond.lt;
    }
    return v === cond;
  });
}

const OPEN = ['open', 'old_proven', 'new_proven'];
function uniqueError(): Error {
  return new Prisma.PrismaClientKnownRequestError('duplicate', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

function fakePrisma(sessions: Row[] = []) {
  const changes: Row[] = [];
  const issues: Row[] = [];
  const audits: Row[] = [];
  const db: any = {
    changes,
    issues,
    audits,
    sessions,
    identity_contact_changes: {
      findFirst: jest.fn(async ({ where }: Row) => {
        const r = changes.find((x) => matches(x, where));
        return r ? { ...r } : null;
      }),
      create: jest.fn(async ({ data }: Row) => {
        const dupIntent = changes.some(
          (x) =>
            x.tenant_id === data.tenant_id &&
            x.principal_id === data.principal_id &&
            x.intent_id === data.intent_id,
        );
        const dupOpen = changes.some(
          (x) =>
            x.tenant_id === data.tenant_id &&
            x.principal_id === data.principal_id &&
            OPEN.includes(x.state),
        );
        if (dupIntent || dupOpen) throw uniqueError();
        const row = {
          old_code_attempts: 0,
          new_code_attempts: 0,
          operator_id: null,
          ...data,
        };
        changes.push(row);
        return { ...row };
      }),
      updateMany: jest.fn(async ({ where, data }: Row) => {
        const hit = changes.filter((x) => matches(x, where));
        hit.forEach((x) => Object.assign(x, data));
        return { count: hit.length };
      }),
      updateManyAndReturn: jest.fn(async ({ where, data }: Row) => {
        const hit = changes.filter((x) => matches(x, where));
        for (const x of hit) {
          for (const [k, v] of Object.entries(data)) {
            x[k] =
              v && typeof v === 'object' && 'increment' in v
                ? x[k] + v.increment
                : v;
          }
        }
        return hit.map((x) => ({ ...x }));
      }),
    },
    identity_contact_change_code_issues: {
      create: jest.fn(async ({ data }: Row) => issues.push(data)),
      count: jest.fn(
        async ({ where }: Row) =>
          issues.filter((x) => matches(x, where)).length,
      ),
    },
    user_sessions: {
      updateMany: jest.fn(async ({ where, data }: Row) => {
        const hit = sessions.filter((x) => matches(x, where));
        hit.forEach((x) => Object.assign(x, data));
        return { count: hit.length };
      }),
    },
    ...auditFactsTableFake(),
    audit_logs: { create: jest.fn(async ({ data }: Row) => audits.push(data)) },
    // ADR-012 F18: the native custody row of an ended native-bound session
    // (this fake holds no native bind, so it writes none).
    $executeRaw: jest.fn(async () => 0),
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(db)),
  };
  return db;
}

function req(sub = ME, extra: Row = {}) {
  return {
    user: { sub, tenant_id: TENANT, sessionId: 'sess-current' },
    authorizedRoles: [],
    ...extra,
  } as never;
}

function codeFor(ports: SandboxContactChangePorts, kind: string): string {
  const msg = [...ports.outbox].reverse().find((m) => m.kind === kind);
  return /(\d{6})/.exec(msg?.body ?? '')?.[1] ?? '';
}

function setup(options = {}, sessions: Row[] = []) {
  const prisma = fakePrisma(sessions);
  const ports = createSandboxContactChangePorts(options);
  const svc = new IdentityContactChangeService(prisma, ports);
  return { prisma, ports, svc };
}

async function expectCode(p: Promise<unknown>, code: string) {
  await expect(p).rejects.toMatchObject({ response: { code } });
}

const saved = { ...process.env };
beforeEach(() => {
  Object.assign(process.env, ENV);
  assertGate.mockImplementation(realGate);
});
afterEach(() => {
  process.env = { ...saved };
});

describe('US-21.4 / FR-027: server-denied by default (FIRST_SCHOOL_PORTAL_V1)', () => {
  it('the route gates refuse before RecentReauthGuard and any read', () => {
    const ctx = { switchToHttp: () => ({ getRequest: () => req() }) } as never;
    for (const g of [
      new ContactChangeGate(),
      new ContactChangeOperatorGate(),
    ]) {
      try {
        g.canActivate(ctx);
        throw new Error('expected refusal');
      } catch (error) {
        expect(error).toBeInstanceOf(DomainException);
        expect((error as DomainException).code).toBe(
          ErrorCode.RELEASE_OPERATION_DISABLED,
        );
      }
    }
  });

  it('every service method refuses before touching the database', async () => {
    const { svc, prisma } = setup();
    const calls = [
      () =>
        svc.start(req(), {
          intent_id: intent(1),
          channel: 'email',
          new_contact: NEW_EMAIL,
        }),
      () => svc.current(req()),
      () => svc.proveOld(req(), intent(1), { code: '000000' }),
      () =>
        svc.proveNew(req(), intent(1), {
          code: '000000',
          new_contact: NEW_EMAIL,
        }),
      () => svc.cancel(req(), intent(1)),
      () =>
        svc.recordOperatorEvidence(req(ADMIN_A), intent(1), {
          callback_ref: 'cb-1',
        }),
      () => svc.confirmOperatorEvidence(req(ADMIN_B), intent(1)),
    ];
    for (const call of calls) {
      // Sync throw or rejected promise: both must be the disabled refusal.
      await expect(Promise.resolve().then(call)).rejects.toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
      });
    }
    expect(prisma.identity_contact_changes.findFirst).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe('US-21.4 / FR-014 / FR-027 with BP-ACCOUNT-CONTACT-001 admitted in this test', () => {
  beforeEach(() => assertGate.mockImplementation(() => undefined));

  async function provenOld(s: ReturnType<typeof setup>, n = 1) {
    const view = await s.svc.start(req(), {
      intent_id: intent(n),
      channel: 'email',
      new_contact: NEW_EMAIL,
    });
    await s.svc.proveOld(req(), view.id, {
      code: codeFor(s.ports, 'old_code'),
    });
    return view;
  }

  it('happy path: old code, new code, completed, other sessions revoked, audit with opaque ids', async () => {
    const sessions = [
      {
        user_id: ME,
        tenant_id: TENANT,
        session_token: 'sess-current',
        is_active: true,
      },
      {
        user_id: ME,
        tenant_id: TENANT,
        session_token: 'sess-phone',
        is_active: true,
      },
      {
        user_id: OTHER,
        tenant_id: TENANT,
        session_token: 'sess-x',
        is_active: true,
      },
    ];
    const s = setup({}, sessions);
    const started = await provenOld(s);
    expect(started).toMatchObject({ state: 'open', old_proof_method: 'code' });
    expect(JSON.stringify(started)).not.toContain(NEW_EMAIL);
    const done = await s.svc.proveNew(req(), started.id, {
      code: codeFor(s.ports, 'new_code'),
      new_contact: NEW_EMAIL,
    });
    expect(done.state).toBe('completed');
    expect(sessions.map((x) => x.is_active)).toEqual([true, false, true]);
    expect(s.ports.revocations).toEqual([
      { principalId: ME, keep: 'sess-current' },
    ]);
    const audit = s.prisma.audits.find(
      (a: Row) => a.action === 'identity.contact.changed',
    );
    expect(audit).toMatchObject({ tenant_id: TENANT, resource_id: started.id });
    expect(JSON.stringify(audit)).not.toContain(NEW_EMAIL);
    expect(JSON.stringify(s.prisma.changes)).not.toContain(NEW_EMAIL);
  });

  it('the old-channel notice never contains the new value', async () => {
    const s = setup();
    const started = await provenOld(s);
    await s.svc.proveNew(req(), started.id, {
      code: codeFor(s.ports, 'new_code'),
      new_contact: NEW_EMAIL,
    });
    const notice = s.ports.outbox.find((m) => m.kind === 'old_notice');
    expect(notice).toBeDefined();
    expect(notice?.to).toBeUndefined();
    expect(JSON.stringify(notice)).not.toContain(NEW_EMAIL);
    expect(JSON.stringify(notice)).not.toContain('new.owner');
  });

  it('a lost response retries the same intent to one state and sends nothing twice', async () => {
    const s = setup();
    const body = {
      intent_id: intent(7),
      channel: 'email' as const,
      new_contact: NEW_EMAIL,
    };
    const first = await s.svc.start(req(), body);
    const retry = await s.svc.start(req(), body);
    expect(retry.id).toBe(first.id);
    expect(s.prisma.changes).toHaveLength(1);
    expect(s.ports.outbox).toHaveLength(2);
    expect(s.prisma.issues).toHaveLength(1);
    // A lost prove-new response retries to the same completed state.
    await s.svc.proveOld(req(), first.id, {
      code: codeFor(s.ports, 'old_code'),
    });
    const proveNew = {
      code: codeFor(s.ports, 'new_code'),
      new_contact: NEW_EMAIL,
    };
    await s.svc.proveNew(req(), first.id, proveNew);
    const again = await s.svc.proveNew(req(), first.id, proveNew);
    expect(again.state).toBe('completed');
    expect(s.ports.applied).toHaveLength(1);
    expect(
      s.prisma.audits.filter(
        (a: Row) => a.action === 'identity.contact.changed',
      ),
    ).toHaveLength(1);
  });

  it('the same intent with a different contact digest is IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST', async () => {
    const s = setup();
    await s.svc.start(req(), {
      intent_id: intent(8),
      channel: 'email',
      new_contact: NEW_EMAIL,
    });
    await expectCode(
      s.svc.start(req(), {
        intent_id: intent(8),
        channel: 'email',
        new_contact: 'other@example.test',
      }),
      'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    );
  });

  it('a recycled contact cannot bind: no lookup by contact, provider conflict is disputed with no merge or session effect', async () => {
    const sessions = [
      {
        user_id: ME,
        tenant_id: TENANT,
        session_token: 'sess-phone',
        is_active: true,
      },
    ];
    const s = setup({ apply: 'conflict' }, sessions);
    const started = await provenOld(s);
    const out = await s.svc.proveNew(req(), started.id, {
      code: codeFor(s.ports, 'new_code'),
      new_contact: NEW_EMAIL,
    });
    expect(out.state).toBe('disputed');
    expect(sessions[0].is_active).toBe(true);
    expect(s.ports.applied).toHaveLength(0);
    // Every read was predicated on THIS principal; contact is never a key.
    for (const [args] of s.prisma.identity_contact_changes.findFirst.mock
      .calls) {
      expect(args.where.principal_id).toBe(ME);
      expect(args.where).not.toHaveProperty('new_contact_digest');
    }
    expect(
      s.prisma.audits.some((a: Row) => a.action === 'identity.contact.changed'),
    ).toBe(false);
  });

  it('start is enumeration-neutral: the same shape whatever the contact', async () => {
    const a = setup();
    const b = setup();
    const x = await a.svc.start(req(), {
      intent_id: intent(1),
      channel: 'email',
      new_contact: NEW_EMAIL,
    });
    const y = await b.svc.start(req(), {
      intent_id: intent(1),
      channel: 'email',
      new_contact: 'used.by.someone@example.test',
    });
    expect(Object.keys(x).sort()).toEqual(Object.keys(y).sort());
    expect({ ...x, id: '', expires_at: '' }).toEqual({
      ...y,
      id: '',
      expires_at: '',
    });
  });

  it('the verification budget answers 429 after BFF_VERIFICATION_LIMIT issues per window', async () => {
    const s = setup();
    for (let n = 1; n <= 3; n++) {
      const v = await s.svc.start(req(), {
        intent_id: intent(n),
        channel: 'email',
        new_contact: NEW_EMAIL,
      });
      await s.svc.cancel(req(), v.id);
    }
    const fourth = s.svc.start(req(), {
      intent_id: intent(4),
      channel: 'email',
      new_contact: NEW_EMAIL,
    });
    await expectCode(fourth, ErrorCode.IDENTITY_CONTACT_CHANGE_BUDGET);
    expect(ERROR_STATUS_MAP[ErrorCode.IDENTITY_CONTACT_CHANGE_BUDGET]).toBe(
      429,
    );
  });

  it('the budget follows configuration, not a code constant', async () => {
    process.env.BFF_VERIFICATION_LIMIT = '1';
    const s = setup();
    const v = await s.svc.start(req(), {
      intent_id: intent(1),
      channel: 'email',
      new_contact: NEW_EMAIL,
    });
    await s.svc.cancel(req(), v.id);
    await expectCode(
      s.svc.start(req(), {
        intent_id: intent(2),
        channel: 'email',
        new_contact: NEW_EMAIL,
      }),
      ErrorCode.IDENTITY_CONTACT_CHANGE_BUDGET,
    );
  });

  it('wrong codes spend attempts and the last one cancels the change', async () => {
    const s = setup();
    const v = await s.svc.start(req(), {
      intent_id: intent(1),
      channel: 'email',
      new_contact: NEW_EMAIL,
    });
    const right = codeFor(s.ports, 'old_code');
    const wrong = right === '000000' ? '111111' : '000000';
    for (let i = 0; i < 3; i++) {
      await expectCode(
        s.svc.proveOld(req(), v.id, { code: wrong }),
        ErrorCode.IDENTITY_CONTACT_CHANGE_REFUSED,
      );
    }
    expect(s.prisma.changes[0].state).toBe('cancelled');
    await expect(
      s.svc.proveOld(req(), v.id, { code: right }),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('another principal cannot see or prove my change (neutral refusal)', async () => {
    const s = setup();
    const v = await s.svc.start(req(), {
      intent_id: intent(1),
      channel: 'email',
      new_contact: NEW_EMAIL,
    });
    await expectCode(
      s.svc.proveOld(req(OTHER), v.id, { code: codeFor(s.ports, 'old_code') }),
      ErrorCode.IDENTITY_CONTACT_CHANGE_REFUSED,
    );
  });

  it('a lost old channel needs operator call-back evidence and a second administrator', async () => {
    const s = setup({ secondAdministrator: true });
    const v = await s.svc.start(req(), {
      intent_id: intent(1),
      channel: 'email',
      new_contact: NEW_EMAIL,
      old_channel_lost: true,
    });
    expect(v.old_proof_method).toBe('operator_assisted');
    expect(s.ports.outbox.some((m) => m.kind === 'old_code')).toBe(false);
    // The new channel alone never proves authority.
    await expectCode(
      s.svc.proveNew(req(), v.id, {
        code: codeFor(s.ports, 'new_code'),
        new_contact: NEW_EMAIL,
      }),
      ErrorCode.IDENTITY_CONTACT_CHANGE_STATE,
    );
    await expect(
      s.svc.recordOperatorEvidence(req(ME), v.id, { callback_ref: 'cb-1' }),
    ).rejects.toThrow('This action is not permitted.');
    const recorded = await s.svc.recordOperatorEvidence(req(ADMIN_A), v.id, {
      callback_ref: 'cb-1',
    });
    expect(recorded).toMatchObject({
      state: 'open',
      awaiting_second_administrator: true,
    });
    await expect(
      s.svc.confirmOperatorEvidence(req(ADMIN_A), v.id),
    ).rejects.toThrow('This action is not permitted.');
    const confirmed = await s.svc.confirmOperatorEvidence(req(ADMIN_B), v.id);
    expect(confirmed.state).toBe('old_proven');
    const done = await s.svc.proveNew(req(), v.id, {
      code: codeFor(s.ports, 'new_code'),
      new_contact: NEW_EMAIL,
    });
    expect(done.state).toBe('completed');
  });

  it('with no second administrator, the absence is recorded as evidence', async () => {
    const s = setup({ secondAdministrator: false });
    const v = await s.svc.start(req(), {
      intent_id: intent(1),
      channel: 'email',
      new_contact: NEW_EMAIL,
      old_channel_lost: true,
    });
    const out = await s.svc.recordOperatorEvidence(req(ADMIN_A), v.id, {
      callback_ref: 'cb-2',
    });
    expect(out.state).toBe('old_proven');
    expect(s.prisma.changes[0]).toMatchObject({
      operator_id: ADMIN_A,
      second_admin_absent: true,
    });
  });

  it('a new-channel delivery failure leaves no open change and a neutral refusal', async () => {
    const s = setup({ newChannel: 'failed' });
    await expectCode(
      s.svc.start(req(), {
        intent_id: intent(1),
        channel: 'email',
        new_contact: NEW_EMAIL,
      }),
      ErrorCode.IDENTITY_CONTACT_CHANGE_NOT_STARTED,
    );
    expect(s.prisma.changes[0].state).toBe('cancelled');
  });

  it('a failed provider apply keeps new_proven; the same step retried completes once', async () => {
    const s = setup();
    const started = await provenOld(s);
    const body = { code: codeFor(s.ports, 'new_code'), new_contact: NEW_EMAIL };
    const applyContact = s.ports.applyContact;
    s.ports.applyContact = async () => 'failed';
    await expectCode(
      s.svc.proveNew(req(), started.id, body),
      ErrorCode.IDENTITY_CONTACT_CHANGE_UNAVAILABLE,
    );
    expect(s.prisma.changes[0].state).toBe('new_proven');
    await expectCode(
      s.svc.cancel(req(), started.id),
      ErrorCode.IDENTITY_CONTACT_CHANGE_STATE,
    );
    s.ports.applyContact = applyContact;
    expect((await s.svc.proveNew(req(), started.id, body)).state).toBe(
      'completed',
    );
  });

  it('an impersonating support session cannot change a contact', async () => {
    const s = setup();
    const impersonated = req(ME, {
      user: { sub: ME, tenant_id: TENANT, actorSub: ADMIN_A },
    });
    await expect(
      Promise.resolve().then(() =>
        s.svc.start(impersonated, {
          intent_id: intent(1),
          channel: 'email',
          new_contact: NEW_EMAIL,
        }),
      ),
    ).rejects.toThrow('This action is not permitted.');
    expect(s.prisma.changes).toHaveLength(0);
  });
});
