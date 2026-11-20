import { ErrorCode } from '../common/errors/error-codes';
import type { AlumniOecCapability } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  UNCONFIGURED_EVENT_OPS_PORTS,
  type AlumniEventOpsPorts,
} from './alumni-event-ops.ports';
import { correctCheckIn, recordCheckIn } from './alumni-event-checkin.helper';
import { recordAttendanceDecision } from './alumni-event-attendance.helper';

/**
 * Feature 48 proof: BP-BLUEPRINT-0713-001 FR-009, BP-BLUEPRINT-0713-CHECKIN-001
 * FR-010 and BP-BLUEPRINT-0713-ATTENDANCE-001 FR-011 through the real
 * check-in and attendance helpers on one shared in-memory evidence ledger.
 * Only Prisma, audit and the event-version port are doubled.
 */
const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const EVENT = '33333333-3333-4333-8333-333333333333';
const OTHER_EVENT = '44444444-4444-4444-8444-444444444444';
const P1 = '55555555-5555-4555-8555-555555555555';
const REGISTERED_ONLY = '66666666-6666-4666-8666-666666666666';
const AT = '2026-11-12T09:00:00.000Z';
const actor = (userId: string, ...caps: AlumniOecCapability[]) => ({
  tenantId: T,
  organizationId: ORG,
  userId,
  capabilities: new Set(caps),
});
const OPERATOR = actor('operator-1', 'alumni.event.operate');
const DECIDER = actor('decider-1', 'alumni.event.attendance');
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

function world() {
  const checkIns: Row[] = [];
  const decisions: Row[] = [];
  const disclosure = {
    grants: jest.fn(),
    media: jest.fn(),
    thanks: jest.fn(),
    responses: jest.fn(),
  };
  const registrations = jest.fn(async ({ where }: { where: Row }) =>
    [P1, REGISTERED_ONLY].includes(where.id as string) &&
    where.event_id === EVENT &&
    where.tenant_id === T
      ? { id: where.id }
      : null,
  );
  const prisma = {
    alumni_event_registrations: { findFirst: registrations },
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
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          decisions
            .filter((row) => matches(row, where))
            .sort((a, b) => (b.version as number) - (a.version as number))[0] ??
          null,
      ),
      count: jest.fn(
        async ({ where }: { where: Row }) =>
          decisions.filter((row) => matches(row, where)).length,
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const clash = decisions.some(
          (r) =>
            r.intent_id === data.intent_id ||
            (r.event_id === data.event_id &&
              r.participant_id === data.participant_id &&
              r.version === data.version),
        );
        if (clash) throw Object.assign(new Error('unique'), { code: 'P2002' });
        const row = { id: `dec-${decisions.length + 1}`, ...data };
        decisions.push(row);
        return row;
      }),
    },
    alumni_event_feedback_grants: {
      create: disclosure.grants,
      upsert: disclosure.grants,
      update: disclosure.grants,
    },
    alumni_media_consents: {
      create: disclosure.media,
      upsert: disclosure.media,
      update: disclosure.media,
    },
    alumni_event_thanks: { create: disclosure.thanks },
    alumni_event_feedback_responses: { create: disclosure.responses },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  const audit = { logAwait: jest.fn(async () => undefined) };
  return {
    prisma,
    audit,
    checkIns,
    decisions,
    registrations,
    disclosure,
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
const checkIn = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: 'intent-ci-1',
    event_version: 2,
    participant_id: P1,
    occurred_at: AT,
    ...over,
  }) as never;
const decide = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: 'intent-dec-1',
    event_version: 2,
    participant_id: P1,
    check_in_id: 'ci-1',
    outcome: 'PRESENT',
    reason: 'Checked in at the door',
    expected_version: 0,
    ...over,
  }) as never;
const noDisclosureWrites = (w: ReturnType<typeof world>) =>
  expect(Object.values(w.disclosure).map((fn) => fn.mock.calls.length)).toEqual(
    [0, 0, 0, 0],
  );

describe('BP-BLUEPRINT-0713-001 FR-009 participation grants no survey, media or message authority', () => {
  it('BP-BLUEPRINT-0713-001 FR-009: recording check-in evidence and an attendance decision derive no media, feedback or messaging permission and write no disclosure fact', async () => {
    const w = world();
    const evidence = await recordCheckIn(
      w.deps,
      ports,
      OPERATOR,
      EVENT,
      checkIn(),
    );
    const decision = await recordAttendanceDecision(
      w.deps,
      ports,
      DECIDER,
      EVENT,
      decide(),
    );
    expect(evidence.derived_permissions).toEqual({
      media: false,
      feedback: false,
      messaging: false,
    });
    expect(decision.derived_permissions).toEqual({
      media: false,
      feedback: false,
      messaging: false,
    });
    expect(decision.outcome).toBe('PRESENT');
    noDisclosureWrites(w);
    const tables = w.audit.logAwait.mock.calls.map(
      (c) => (c as unknown as [{ resourceType: string }])[0].resourceType,
    );
    expect(tables).toEqual([
      'alumni.event.check_in.recorded',
      'alumni.event.attendance.decided',
    ]);
  });

  it('BP-BLUEPRINT-0713-001 FR-009: the check-in operator cannot decide attendance and the attendance decider cannot record check-ins', async () => {
    const w = world();
    expect(
      await codeOf(recordCheckIn(w.deps, ports, DECIDER, EVENT, checkIn())),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    await recordCheckIn(w.deps, ports, OPERATOR, EVENT, checkIn());
    expect(
      await codeOf(
        recordAttendanceDecision(w.deps, ports, OPERATOR, EVENT, decide()),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(w.decisions).toHaveLength(0);
    noDisclosureWrites(w);
  });
});

describe('BP-BLUEPRINT-0713-CHECKIN-001 FR-010 check-in evidence', () => {
  it('BP-BLUEPRINT-0713-CHECKIN-001 FR-010: evidence is attributable to time, version, event, participant and operator, scoped to the tenant and school', async () => {
    const w = world();
    await recordCheckIn(w.deps, ports, OPERATOR, EVENT, checkIn());
    expect(w.checkIns[0]).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      event_id: EVENT,
      event_version: 2,
      participant_id: P1,
      actor_or_device: 'operator-1',
      occurred_at: new Date(AT),
      corrects_id: null,
    });
    expect(w.registrations.mock.calls[0][0].where).toMatchObject({
      id: P1,
      event_id: EVENT,
      tenant_id: T,
    });
    expect(
      w.registrations.mock.calls[0][0].where.alumni_events.is.users.is.staff.is,
    ).toEqual({ organization_id: ORG, deleted_at: null });
    // attendance is not decided by check-in
    expect(w.decisions).toHaveLength(0);
    expect(
      w.prisma.alumni_event_ops_attendance_decisions.create,
    ).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0713-CHECKIN-001 FR-010: a repeated intent retains one item while another event, another participant, a stale version or a revoked operator is denied', async () => {
    const w = world();
    const first = await recordCheckIn(
      w.deps,
      ports,
      OPERATOR,
      EVENT,
      checkIn(),
    );
    expect(
      (await recordCheckIn(w.deps, ports, OPERATOR, EVENT, checkIn())).id,
    ).toBe(first.id);
    expect(
      await codeOf(
        recordCheckIn(w.deps, ports, OPERATOR, OTHER_EVENT, checkIn()),
      ),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
    expect(
      await codeOf(
        recordCheckIn(
          w.deps,
          ports,
          OPERATOR,
          EVENT,
          checkIn({ participant_id: REGISTERED_ONLY }),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
    expect(
      await codeOf(
        recordCheckIn(
          w.deps,
          ports,
          OPERATOR,
          EVENT,
          checkIn({ intent_id: 'intent-ci-2', participant_id: 'unregistered' }),
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        recordCheckIn(
          w.deps,
          ports,
          OPERATOR,
          EVENT,
          checkIn({ intent_id: 'intent-ci-3', event_version: 1 }),
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        recordCheckIn(
          w.deps,
          ports,
          OPERATOR,
          EVENT,
          checkIn({ intent_id: 'intent-ci-4' }),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(
      await codeOf(
        recordCheckIn(w.deps, ports, actor('operator-1'), EVENT, checkIn()),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(w.checkIns).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0713-CHECKIN-001 FR-010: a correction appends attribution, keeps the original and flags the dependent attendance decision for reassessment', async () => {
    const w = world();
    await recordCheckIn(w.deps, ports, OPERATOR, EVENT, checkIn());
    await recordAttendanceDecision(w.deps, ports, DECIDER, EVENT, decide());
    const fixer = actor('operator-2', 'alumni.event.operate');
    const fix = await correctCheckIn(w.deps, fixer, EVENT, 'ci-1', {
      intent_id: 'intent-fix-1',
      occurred_at: '2026-11-12T09:30:00.000Z',
      reason: 'wrong door clock',
    });
    expect(fix).toMatchObject({
      corrects_id: 'ci-1',
      reassessment_required: 1,
    });
    expect(w.checkIns).toHaveLength(2);
    expect(w.checkIns[0]).toMatchObject({
      id: 'ci-1',
      actor_or_device: 'operator-1',
      corrects_id: null,
    });
    expect(w.checkIns[1]).toMatchObject({
      corrects_id: 'ci-1',
      actor_or_device: 'operator-2',
      correction_reason: 'wrong door clock',
      participant_id: P1,
      event_version: 2,
    });
    // the already-corrected item cannot be corrected twice, and a correction needs the capability and an item of this event
    expect(
      await codeOf(
        correctCheckIn(w.deps, fixer, EVENT, 'ci-1', {
          intent_id: 'intent-fix-2',
          occurred_at: AT,
          reason: 'again',
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(
      await codeOf(
        correctCheckIn(w.deps, actor('x'), EVENT, 'ci-1', {
          intent_id: 'intent-fix-3',
          occurred_at: AT,
          reason: 'r',
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(
      await codeOf(
        correctCheckIn(w.deps, fixer, OTHER_EVENT, 'ci-1', {
          intent_id: 'intent-fix-4',
          occurred_at: AT,
          reason: 'r',
        }),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(w.checkIns).toHaveLength(2);
    noDisclosureWrites(w);
  });
});

describe('BP-BLUEPRINT-0713-ATTENDANCE-001 FR-011 attendance decisions', () => {
  it('BP-BLUEPRINT-0713-ATTENDANCE-001 FR-011: registration alone never marks present or absent, and a decision needs a reason', async () => {
    const w = world();
    expect(
      await codeOf(
        recordAttendanceDecision(
          w.deps,
          ports,
          DECIDER,
          EVENT,
          decide({ participant_id: REGISTERED_ONLY }),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_EVENT_EVIDENCE_REQUIRED);
    expect(
      await codeOf(
        recordAttendanceDecision(
          w.deps,
          ports,
          DECIDER,
          EVENT,
          decide({ participant_id: REGISTERED_ONLY, outcome: 'ABSENT' }),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_EVENT_EVIDENCE_REQUIRED);
    expect(w.registrations).not.toHaveBeenCalled();
    await recordCheckIn(w.deps, ports, OPERATOR, EVENT, checkIn());
    expect(
      await codeOf(
        recordAttendanceDecision(
          w.deps,
          ports,
          DECIDER,
          EVENT,
          decide({ intent_id: 'intent-dec-2', reason: '   ' }),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_EVENT_EVIDENCE_REQUIRED);
    expect(w.decisions).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0713-ATTENDANCE-001 FR-011: a wrong operator, event or version denies, and the evidence must belong to this event, version and participant', async () => {
    const w = world();
    await recordCheckIn(w.deps, ports, OPERATOR, EVENT, checkIn());
    expect(
      await codeOf(
        recordAttendanceDecision(
          w.deps,
          ports,
          actor('d', 'alumni.event.operate'),
          EVENT,
          decide(),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(
      await codeOf(
        recordAttendanceDecision(
          w.deps,
          ports,
          DECIDER,
          OTHER_EVENT,
          decide({ intent_id: 'intent-dec-3' }),
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        recordAttendanceDecision(
          w.deps,
          ports,
          DECIDER,
          EVENT,
          decide({ intent_id: 'intent-dec-4', event_version: 1 }),
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        recordAttendanceDecision(
          w.deps,
          ports,
          DECIDER,
          EVENT,
          decide({
            intent_id: 'intent-dec-5',
            participant_id: REGISTERED_ONLY,
          }),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_EVENT_EVIDENCE_REQUIRED);
    expect(
      w.prisma.alumni_event_ops_check_ins.findFirst.mock.calls.at(-1)?.[0]
        .where,
    ).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      event_id: EVENT,
      participant_id: REGISTERED_ONLY,
    });
    expect(w.decisions).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0713-ATTENDANCE-001 FR-011: disputed evidence is corrected and reassessed, the stale decision stays in history, and a stale expected version is refused', async () => {
    const w = world();
    await recordCheckIn(w.deps, ports, OPERATOR, EVENT, checkIn());
    const first = await recordAttendanceDecision(
      w.deps,
      ports,
      DECIDER,
      EVENT,
      decide(),
    );
    expect(first).toMatchObject({
      version: 1,
      supersedes_version: null,
      outcome: 'PRESENT',
      check_in_id: 'ci-1',
    });
    // same intent replays, a changed outcome on it is a reused intent
    expect(
      (await recordAttendanceDecision(w.deps, ports, DECIDER, EVENT, decide()))
        .id,
    ).toBe(first.id);
    expect(
      await codeOf(
        recordAttendanceDecision(
          w.deps,
          ports,
          DECIDER,
          EVENT,
          decide({ outcome: 'ABSENT' }),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
    await correctCheckIn(w.deps, OPERATOR, EVENT, 'ci-1', {
      intent_id: 'intent-fix-9',
      occurred_at: '2026-11-12T10:00:00.000Z',
      reason: 'disputed',
    });
    // the old evidence is superseded: deciding on it is refused
    expect(
      await codeOf(
        recordAttendanceDecision(
          w.deps,
          ports,
          DECIDER,
          EVENT,
          decide({ intent_id: 'intent-dec-6', expected_version: 1 }),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    // reassessment on the corrected head with the right expected version
    const second = await recordAttendanceDecision(
      w.deps,
      ports,
      DECIDER,
      EVENT,
      decide({
        intent_id: 'intent-dec-7',
        check_in_id: 'ci-2',
        outcome: 'ABSENT',
        reason: 'door log disputes',
        expected_version: 1,
      }),
    );
    expect(second).toMatchObject({
      version: 2,
      supersedes_version: 1,
      outcome: 'ABSENT',
      check_in_id: 'ci-2',
    });
    expect(
      w.decisions.map((d) => [d.version, d.outcome, d.decided_by]),
    ).toEqual([
      [1, 'PRESENT', 'decider-1'],
      [2, 'ABSENT', 'decider-1'],
    ]);
    // a decision from a stale expected version is refused
    expect(
      await codeOf(
        recordAttendanceDecision(
          w.deps,
          ports,
          DECIDER,
          EVENT,
          decide({
            intent_id: 'intent-dec-8',
            check_in_id: 'ci-2',
            expected_version: 1,
          }),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(w.decisions).toHaveLength(2);
    expect(
      w.decisions.every((d) => d.tenant_id === T && d.organization_id === ORG),
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0713-ATTENDANCE-001 FR-011: an attendance decision grants no survey, media or communication permission', async () => {
    const w = world();
    await recordCheckIn(w.deps, ports, OPERATOR, EVENT, checkIn());
    const res = await recordAttendanceDecision(
      w.deps,
      ports,
      DECIDER,
      EVENT,
      decide(),
    );
    expect(res.derived_permissions).toEqual({
      media: false,
      feedback: false,
      messaging: false,
    });
    noDisclosureWrites(w);
  });
});
