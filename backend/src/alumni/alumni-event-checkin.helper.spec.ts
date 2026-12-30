import { ErrorCode } from '../common/errors/error-codes';
import type { AlumniOecCapability } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import type { AlumniEventOpsPorts } from './alumni-event-ops.ports';
import { UNCONFIGURED_EVENT_OPS_PORTS } from './alumni-event-ops.ports';
import { correctCheckIn, recordCheckIn } from './alumni-event-checkin.helper';

/** FR-010 (BP-BLUEPRINT-0713-CHECKIN-AC-001): check-in evidence behaviour. */

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const EVENT = '33333333-3333-4333-8333-333333333333';
const OTHER_EVENT = '44444444-4444-4444-8444-444444444444';
const PARTICIPANT = '55555555-5555-4555-8555-555555555555';
const OTHER_PARTICIPANT = '66666666-6666-4666-8666-666666666666';
const AT = '2026-11-12T09:00:00.000Z';

const actor = (userId: string, ...caps: AlumniOecCapability[]) => ({
  tenantId: T,
  organizationId: ORG,
  userId,
  capabilities: new Set(caps),
});

const codeOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return (error as { getResponse(): { code: string } }).getResponse().code;
  }
  throw new Error('expected a refusal');
};

type Row = Record<string, unknown>;
const matches = (row: Row, where: Row) =>
  Object.entries(where).every(([key, value]) => {
    if (value && typeof value === 'object' && 'in' in (value as Row))
      return (value as { in: unknown[] }).in.includes(row[key]);
    return (row[key] ?? null) === value;
  });

function makeDeps() {
  const checkIns: Row[] = [];
  const decisions: Row[] = [];
  const consentWrites = jest.fn();
  const prisma = {
    alumni_event_registrations: {
      findFirst: jest.fn(async ({ where }: { where: Row }) =>
        where.id === PARTICIPANT &&
        where.event_id === EVENT &&
        where.tenant_id === T
          ? { id: PARTICIPANT }
          : null,
      ),
    },
    alumni_event_ops_check_ins: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          checkIns.find((row) => matches(row, where)) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        if (checkIns.some((row) => row.intent_id === data.intent_id))
          throw Object.assign(new Error('unique'), { code: 'P2002' });
        const row = {
          id: `ci-${checkIns.length + 1}`,
          corrects_id: null,
          correction_reason: null,
          ...data,
        };
        checkIns.push(row);
        return row;
      }),
    },
    alumni_event_ops_attendance_decisions: {
      count: jest.fn(
        async ({ where }: { where: Row }) =>
          decisions.filter((row) => matches(row, where)).length,
      ),
    },
    alumni_media_consents: { create: consentWrites, upsert: consentWrites },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  const audit = { logAwait: jest.fn(async () => undefined) };
  return {
    prisma,
    audit,
    checkIns,
    decisions,
    consentWrites,
    deps: { prisma, audit } as never,
  };
}

const ports: AlumniEventOpsPorts = {
  ...UNCONFIGURED_EVENT_OPS_PORTS,
  eventVersion: async (_t, _o, eventId, version) =>
    eventId === EVENT && version === 2
      ? {
          id: 'ev-v2',
          version: 2,
          state: 'PUBLISHED',
          audienceRuleVersionId: 'arv',
          windowStart: null,
          windowEnd: null,
          capacity: 10,
          providerSessionRef: null,
        }
      : null,
};

const body = (
  over: Partial<{
    intent_id: string;
    event_version: number;
    participant_id: string;
    occurred_at: string;
  }> = {},
) => ({
  intent_id: 'intent-checkin-1',
  organization_id: ORG,
  event_version: 2,
  participant_id: PARTICIPANT,
  occurred_at: AT,
  ...over,
});

describe('FR-010 check-in evidence is idempotent, scoped and correctable', () => {
  it('FR-010 records attributable evidence and a repeated intent retains exactly one item', async () => {
    const { deps, checkIns, audit } = makeDeps();
    const operator = actor('operator-1', 'alumni.event.operate');
    const first = await recordCheckIn(deps, ports, operator, EVENT, body());
    const again = await recordCheckIn(deps, ports, operator, EVENT, body());
    expect(again.id).toBe(first.id);
    expect(checkIns).toHaveLength(1);
    expect(checkIns[0]).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      event_id: EVENT,
      event_version: 2,
      participant_id: PARTICIPANT,
      actor_or_device: 'operator-1',
    });
    expect(first).not.toHaveProperty('participant_id');
    expect(first).not.toHaveProperty('outcome');
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
  });

  it('FR-010 the same intent for another event or participant is denied and one item stays', async () => {
    const { deps, checkIns } = makeDeps();
    const operator = actor('operator-1', 'alumni.event.operate');
    await recordCheckIn(deps, ports, operator, EVENT, body());
    expect(
      await codeOf(recordCheckIn(deps, ports, operator, OTHER_EVENT, body())),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
    expect(
      await codeOf(
        recordCheckIn(
          deps,
          ports,
          operator,
          EVENT,
          body({ participant_id: OTHER_PARTICIPANT }),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
    expect(checkIns).toHaveLength(1);
  });

  it('FR-010 a fresh intent for another event, unregistered participant or stale version is denied', async () => {
    const { deps, checkIns } = makeDeps();
    const operator = actor('operator-1', 'alumni.event.operate');
    expect(
      await codeOf(
        recordCheckIn(
          deps,
          ports,
          operator,
          OTHER_EVENT,
          body({ intent_id: 'intent-other-ev' }),
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        recordCheckIn(
          deps,
          ports,
          operator,
          EVENT,
          body({
            intent_id: 'intent-other-p',
            participant_id: OTHER_PARTICIPANT,
          }),
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        recordCheckIn(
          deps,
          ports,
          operator,
          EVENT,
          body({ intent_id: 'intent-stale', event_version: 1 }),
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(checkIns).toHaveLength(0);
  });

  it('FR-010 a revoked operator is denied, even replaying its own committed intent, and the refusal is audited without the participant', async () => {
    const { deps, checkIns, audit } = makeDeps();
    await recordCheckIn(
      deps,
      ports,
      actor('operator-1', 'alumni.event.operate'),
      EVENT,
      body(),
    );
    audit.logAwait.mockClear();
    const revoked = actor('operator-1');
    expect(
      await codeOf(recordCheckIn(deps, ports, revoked, EVENT, body())),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(checkIns).toHaveLength(1);
    const refusal = JSON.stringify(audit.logAwait.mock.calls);
    expect(refusal).toContain(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(refusal).not.toContain(PARTICIPANT);
  });

  it('FR-010 a second original item for the same participant and version is refused; changes go through corrections', async () => {
    const { deps, checkIns } = makeDeps();
    const operator = actor('operator-1', 'alumni.event.operate');
    await recordCheckIn(deps, ports, operator, EVENT, body());
    expect(
      await codeOf(
        recordCheckIn(
          deps,
          ports,
          operator,
          EVENT,
          body({ intent_id: 'intent-checkin-2' }),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(checkIns).toHaveLength(1);
  });

  it('FR-010 a correction appends attribution, keeps the original and marks dependent decisions for reassessment', async () => {
    const { deps, checkIns, decisions } = makeDeps();
    const operator = actor('operator-1', 'alumni.event.operate');
    const original = await recordCheckIn(deps, ports, operator, EVENT, body());
    decisions.push({
      tenant_id: T,
      organization_id: ORG,
      event_id: EVENT,
      participant_id: PARTICIPANT,
      check_in_id: original.id,
      version: 1,
    });
    const corrector = actor('operator-2', 'alumni.event.operate');
    const fix = {
      intent_id: 'intent-correct-1',
      organization_id: ORG,
      occurred_at: '2026-11-12T09:05:00.000Z',
      reason: 'clock drift on device',
    };
    const corrected = await correctCheckIn(
      deps,
      corrector,
      EVENT,
      original.id,
      fix,
    );
    expect(corrected.corrects_id).toBe(original.id);
    expect(corrected.reassessment_required).toBe(1);
    expect(checkIns).toHaveLength(2);
    expect(checkIns[0]).toMatchObject({
      id: original.id,
      occurred_at: new Date(AT),
    });
    expect(checkIns[1]).toMatchObject({
      actor_or_device: 'operator-2',
      correction_reason: 'clock drift on device',
      participant_id: PARTICIPANT,
    });
    // The superseded item cannot be corrected again (no forked chain).
    expect(
      await codeOf(
        correctCheckIn(deps, corrector, EVENT, original.id, {
          ...fix,
          intent_id: 'intent-correct-2',
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    // Evidence of another event is out of scope.
    expect(
      await codeOf(
        correctCheckIn(deps, corrector, OTHER_EVENT, corrected.id, {
          ...fix,
          intent_id: 'intent-correct-3',
        }),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
  });

  it('FR-010 evidence grants no media or marketing consent', async () => {
    const { deps, consentWrites } = makeDeps();
    const result = await recordCheckIn(
      deps,
      ports,
      actor('operator-1', 'alumni.event.operate'),
      EVENT,
      body(),
    );
    expect(result.derived_permissions).toEqual({
      media: false,
      feedback: false,
      messaging: false,
    });
    expect(consentWrites).not.toHaveBeenCalled();
  });

  it('FR-010 with the unconfigured ports nothing is recorded (deny by default)', async () => {
    const { deps, checkIns } = makeDeps();
    expect(
      await codeOf(
        recordCheckIn(
          deps,
          UNCONFIGURED_EVENT_OPS_PORTS,
          actor('operator-1', 'alumni.event.operate'),
          EVENT,
          body(),
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(checkIns).toHaveLength(0);
  });
});

describe('FR-010 check-in race and chain-integrity branches', () => {
  const unique = () => Object.assign(new Error('unique'), { code: 'P2002' });
  const operator = () => actor('operator-1', 'alumni.event.operate');
  const fix = {
    intent_id: 'intent-correct-x',
    organization_id: ORG,
    occurred_at: '2026-11-12T09:05:00.000Z',
    reason: 'clock drift on device',
  };

  it('answers the concurrent winner when a same-intent record loses the unique race', async () => {
    const { deps, prisma, checkIns } = makeDeps();
    prisma.$transaction.mockImplementationOnce(async () => {
      checkIns.push({
        id: 'ci-winner',
        corrects_id: null,
        correction_reason: null,
        tenant_id: T,
        organization_id: ORG,
        event_id: EVENT,
        event_version: 2,
        participant_id: PARTICIPANT,
        actor_or_device: 'operator-1',
        occurred_at: new Date(AT),
        intent_id: 'intent-checkin-1',
      });
      throw unique();
    });
    const result = await recordCheckIn(deps, ports, operator(), EVENT, body());
    expect(result.id).toBe('ci-winner');
    expect(checkIns).toHaveLength(1);
  });

  it('refuses as stale when the unique race was lost to a different item', async () => {
    const { deps, prisma } = makeDeps();
    prisma.$transaction.mockImplementationOnce(async () => {
      throw unique();
    });
    expect(
      await codeOf(recordCheckIn(deps, ports, operator(), EVENT, body())),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
  });

  it('rethrows non-unique transaction failures', async () => {
    const { deps, prisma } = makeDeps();
    prisma.$transaction.mockImplementationOnce(async () => {
      throw new Error('boom');
    });
    await expect(
      recordCheckIn(deps, ports, operator(), EVENT, body()),
    ).rejects.toThrow('boom');
  });

  it('correction: answers the winner on a unique race, refuses stale otherwise, rethrows others', async () => {
    const { deps, prisma, checkIns } = makeDeps();
    const original = await recordCheckIn(
      deps,
      ports,
      operator(),
      EVENT,
      body(),
    );
    prisma.$transaction.mockImplementationOnce(async () => {
      checkIns.push({
        id: 'ci-win',
        tenant_id: T,
        organization_id: ORG,
        event_id: EVENT,
        event_version: 2,
        participant_id: PARTICIPANT,
        actor_or_device: 'operator-1',
        occurred_at: new Date(fix.occurred_at),
        corrects_id: original.id,
        correction_reason: fix.reason,
        intent_id: fix.intent_id,
      });
      throw unique();
    });
    const won = await correctCheckIn(deps, operator(), EVENT, original.id, fix);
    expect(won.id).toBe('ci-win');
    prisma.$transaction.mockImplementationOnce(async () => {
      throw unique();
    });
    expect(
      await codeOf(
        correctCheckIn(deps, operator(), EVENT, original.id, {
          ...fix,
          intent_id: 'intent-other',
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    prisma.$transaction.mockImplementationOnce(async () => {
      throw new Error('boom');
    });
    await expect(
      correctCheckIn(deps, operator(), EVENT, original.id, {
        ...fix,
        intent_id: 'intent-z',
      }),
    ).rejects.toThrow('boom');
  });

  it('correctionChain refuses a cyclic or over-long chain as stale', async () => {
    const { correctionChain } = await import('./alumni-event-checkin.helper');
    const a = actor('operator-1', 'alumni.event.operate');
    const cyc = {
      alumni_event_ops_check_ins: {
        findFirst: jest.fn(async () => ({ corrects_id: 'x' })),
      },
    };
    expect(await codeOf(correctionChain(cyc as never, a, EVENT, 'x'))).toBe(
      ErrorCode.ALUMNI_VERSION_STALE,
    );
    let n = 0;
    const long = {
      alumni_event_ops_check_ins: {
        findFirst: jest.fn(async () => ({ corrects_id: `id-${++n}` })),
      },
    };
    expect(
      await codeOf(correctionChain(long as never, a, EVENT, 'start')),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(n).toBe(50);
  });
});
