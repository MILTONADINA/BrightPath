import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { ErrorCode } from '../common/errors/error-codes';
import { unconfirmedAcceptTransaction } from './identity-confirmed-email.spec-helper';
import { digestInvitationContact } from './identity-invitation-token.helper';
import {
  acceptIdentityInvitation,
  INVITATION_REFUSAL_FLOOR_MS,
  type InvitationAcceptSession,
} from './identity-invitation-accept.helper';
import {
  INVITATION_REFUSAL_REASONS,
  type InvitationRefusalReason,
} from './identity-invitation-refusal.helper';
import type { InvitationPolicyPorts } from './identity-invitation.ports';

/**
 * FR-026 D5 timing test: every refusal an invitee or unauthenticated caller
 * can observe (expired, revoked, consumed, replayed, wrong subject, wrong
 * tenant, narrowed inviter, unknown token) is indistinguishable by response
 * time: the p95 of 100 samples per reason differs by less than 50 ms between
 * any two reasons, against a mocked Prisma whose calls carry latency.
 */
jest.setTimeout(120_000);

const SAMPLES_PER_REASON = 100;
const P95_BOUND_MS = 50;
/** Test floor: smaller than production so 800 samples stay fast. */
const TEST_FLOOR_MS = 20;
/** Simulated round-trip latency of each mocked database/port call. */
const CALL_LATENCY_MS = 2;

const TOKEN = 'a'.repeat(64);
const INTENT = '55555555-5555-4555-8555-555555555555';
const NOW = new Date('2026-11-10T12:00:00.000Z');
const EMAIL = 'invitee@example.org';

const saved = { ...process.env };
beforeAll(() => {
  process.env.ENCRYPTION_KEY = ['fr-026-t', 'iming-te', 'st-key'].join('');
});
afterAll(() => {
  process.env = { ...saved };
});

const delay = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

function pendingRow(over: Record<string, unknown> = {}) {
  return {
    id: 'inv-1',
    tenant_id: 't-1',
    organization_id: 'org-1',
    state: 'pending',
    expires_at: new Date(NOW.getTime() + 3_600_000),
    issued_by: 'inviter-1',
    intended_contact_digest: digestInvitationContact(EMAIL),
    capability_ceiling_ref: 'ceiling.staff',
    consumed_by_subject: null,
    version: 1,
    ...over,
  };
}

const baseSession: InvitationAcceptSession = {
  subjectId: 's-1',
  tenantId: 't-1',
  verifiedEmail: EMAIL,
  now: NOW,
};

interface Scenario {
  row: Record<string, unknown> | null;
  session: InvitationAcceptSession;
  ceiling: boolean;
  /** AUTH-004: the refusal is decided inside the accept transaction. */
  inTransaction?: true;
}

function scenario(reason: InvitationRefusalReason): Scenario {
  switch (reason) {
    case 'expired':
      return {
        row: pendingRow({ expires_at: NOW }),
        session: baseSession,
        ceiling: true,
      };
    case 'revoked':
      return {
        row: pendingRow({ state: 'revoked' }),
        session: baseSession,
        ceiling: true,
      };
    case 'consumed':
      return {
        row: pendingRow({ state: 'consumed', consumed_by_subject: 's-9' }),
        session: baseSession,
        ceiling: true,
      };
    case 'replayed':
      return {
        row: pendingRow({ state: 'consumed', consumed_by_subject: 's-1' }),
        session: baseSession,
        ceiling: true,
      };
    case 'wrong_subject':
      return {
        row: pendingRow(),
        session: { ...baseSession, verifiedEmail: 'other@example.org' },
        ceiling: true,
      };
    case 'wrong_tenant':
      return {
        row: pendingRow(),
        session: { ...baseSession, tenantId: 't-2' },
        ceiling: true,
      };
    case 'inviter_narrowed':
      return { row: pendingRow(), session: baseSession, ceiling: false };
    case 'unconfirmed_contact':
      // AUTH-004: refused inside the accept transaction (provider fact).
      return {
        row: pendingRow(),
        session: baseSession,
        ceiling: true,
        inTransaction: true,
      };
    case 'unknown_token':
      return { row: null, session: baseSession, ceiling: true };
  }
}

function mockedDeps(s: Scenario, floorMs: number) {
  const calls = { lookup: 0, ceiling: 0, audit: 0, transaction: 0 };
  const prisma = {
    identity_invitations: {
      findUnique: jest.fn(async () => {
        calls.lookup += 1;
        await delay(CALL_LATENCY_MS);
        return s.row;
      }),
    },
    ...auditFactsFake(),
    audit_logs: {
      create: jest.fn(async () => {
        calls.audit += 1;
        await delay(CALL_LATENCY_MS);
        return {};
      }),
    },
    $transaction: jest.fn(
      async (
        fn: Parameters<ReturnType<typeof unconfirmedAcceptTransaction>>[0],
      ) => {
        calls.transaction += 1;
        if (!s.inTransaction) {
          throw new Error('a refusal must not open a transaction');
        }
        return unconfirmedAcceptTransaction()(fn);
      },
    ),
  };
  const ports: InvitationPolicyPorts = {
    withinInviterCeiling: async () => {
      calls.ceiling += 1;
      await delay(CALL_LATENCY_MS);
      return s.ceiling;
    },
    separationOfDutyClear: async () => true,
    deliver: async () => 'sent',
    grantOnAcceptance: async () => 'grant-1',
  };
  return {
    calls,
    deps: { prisma: prisma as never, ports, refusalFloorMs: floorMs },
  };
}

async function sampleOnce(reason: InvitationRefusalReason, floorMs: number) {
  const s = scenario(reason);
  const { deps } = mockedDeps(s, floorMs);
  const started = performance.now();
  let outward = '';
  try {
    await acceptIdentityInvitation(deps, s.session, {
      intent_id: INTENT,
      token: TOKEN,
    });
    outward = 'accepted';
  } catch (error) {
    const e = error as { getStatus(): number; getResponse(): unknown };
    outward = `${e.getStatus()} ${JSON.stringify(e.getResponse())}`;
  }
  return { ms: performance.now() - started, outward };
}

function p95(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(0.95 * sorted.length) - 1];
}

describe('FR-026 refusal timing (D5)', () => {
  it('uses a production floor at least as large as the test bound', () => {
    expect(INVITATION_REFUSAL_FLOOR_MS).toBeGreaterThanOrEqual(P95_BOUND_MS);
  });

  it('every refusal reason does the same lookup work, with no early return before it', async () => {
    const profile: Record<string, unknown> = {};
    expect(Array.from(INVITATION_REFUSAL_REASONS).length).toBeGreaterThan(0);
    for (const reason of INVITATION_REFUSAL_REASONS) {
      const s = scenario(reason);
      const { deps, calls } = mockedDeps(s, 0);
      await expect(
        acceptIdentityInvitation(deps, s.session, {
          intent_id: INTENT,
          token: TOKEN,
        }),
      ).rejects.toMatchObject({ code: ErrorCode.IDENTITY_INVITATION_REFUSED });
      profile[reason] = { ...calls };
    }
    const resolved = { lookup: 1, ceiling: 1, audit: 1, transaction: 0 };
    // AUTH-004: the provider-confirmation refusal is the one reason decided
    // inside the accept transaction; the floor equalises its timing.
    const inTransaction = { ...resolved, transaction: 1 };
    for (const reason of INVITATION_REFUSAL_REASONS) {
      expect({ reason, calls: profile[reason] }).toEqual({
        reason,
        calls:
          reason === 'unknown_token'
            ? // No row: no tenant to scope a ceiling read or audit fact to;
              // the floor covers the difference.
              { lookup: 1, ceiling: 0, audit: 0, transaction: 0 }
            : reason === 'unconfirmed_contact'
              ? inTransaction
              : resolved,
      });
    }
  });

  it(`p95 of ${SAMPLES_PER_REASON} samples per reason differs by < ${P95_BOUND_MS} ms`, async () => {
    const times = new Map<InvitationRefusalReason, number[]>();
    const outwards = new Set<string>();
    for (const reason of INVITATION_REFUSAL_REASONS) times.set(reason, []);
    // Interleave reasons so drift in the host affects every reason alike.
    for (let i = 0; i < SAMPLES_PER_REASON; i += 1) {
      for (const reason of INVITATION_REFUSAL_REASONS) {
        const { ms, outward } = await sampleOnce(reason, TEST_FLOOR_MS);
        times.get(reason)!.push(ms);
        outwards.add(outward);
      }
    }
    // Same status, same body shape, same registered public code.
    expect(outwards.size).toBe(1);
    expect([...outwards][0]).toContain(ErrorCode.IDENTITY_INVITATION_REFUSED);
    expect([...outwards][0].startsWith('409 ')).toBe(true);

    const p95s = INVITATION_REFUSAL_REASONS.map((r) => p95(times.get(r)!));
    const spread = Math.max(...p95s) - Math.min(...p95s);
    expect(spread).toBeLessThan(P95_BOUND_MS);
    // Every refusal waited at least the floor (no fast path).
    for (const reason of INVITATION_REFUSAL_REASONS) {
      expect(Math.min(...times.get(reason)!)).toBeGreaterThanOrEqual(
        TEST_FLOOR_MS - 1,
      );
    }
  });

  it('a failing ceiling read is the same generic refusal, not a 500', async () => {
    const s = scenario('wrong_subject');
    const { deps } = mockedDeps(s, 0);
    deps.ports.withinInviterCeiling = async () => {
      throw new Error('ceiling store unavailable');
    };
    await expect(
      acceptIdentityInvitation(deps, s.session, {
        intent_id: INTENT,
        token: TOKEN,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.IDENTITY_INVITATION_REFUSED });
  });
});
