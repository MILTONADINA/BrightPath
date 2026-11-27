import { ErrorCode } from '../common/errors/error-codes';
import type { AlumniOecCapability } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import type { AlumniEventOpsPorts } from './alumni-event-ops.ports';
import { UNCONFIGURED_EVENT_OPS_PORTS } from './alumni-event-ops.ports';
import { recordAttendanceDecision } from './alumni-event-attendance.helper';

/**
 * FR-011 (BP-BLUEPRINT-0713-ATTENDANCE-AC-001, BP-BLUEPRINT-0713-FRESH024-AC-001):
 * reasoned, versioned attendance decisions from check-in evidence.
 */

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const EVENT = '33333333-3333-4333-8333-333333333333';
const OTHER_EVENT = '44444444-4444-4444-8444-444444444444';
const PARTICIPANT = '55555555-5555-4555-8555-555555555555';
const REGISTERED_ONLY = '66666666-6666-4666-8666-666666666666';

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
  Object.entries(where).every(([key, value]) => (row[key] ?? null) === value);

function makeDeps() {
  const scope = { tenant_id: T, organization_id: ORG };
  const checkIns: Row[] = [
    {
      ...scope,
      id: 'ci-1',
      event_id: EVENT,
      event_version: 2,
      participant_id: PARTICIPANT,
      corrects_id: null,
    },
  ];
  const decisions: Row[] = [];
  const registrations = jest.fn();
  const prisma = {
    alumni_event_registrations: { findFirst: registrations },
    alumni_event_ops_check_ins: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          checkIns.find((row) => matches(row, where)) ?? null,
      ),
    },
    alumni_event_ops_attendance_decisions: {
      findFirst: jest.fn(async ({ where }: { where: Row }) => {
        const hits = decisions
          .filter((row) => matches(row, where))
          .sort((a, b) => (b.version as number) - (a.version as number));
        return hits[0] ?? null;
      }),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const clash = decisions.some(
          (row) =>
            row.intent_id === data.intent_id ||
            (row.event_id === data.event_id &&
              row.participant_id === data.participant_id &&
              row.version === data.version),
        );
        if (clash) throw Object.assign(new Error('unique'), { code: 'P2002' });
        const row = { id: `dec-${decisions.length + 1}`, ...data };
        decisions.push(row);
        return row;
      }),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  const audit = { logAwait: jest.fn(async () => undefined) };
  return {
    checkIns,
    decisions,
    registrations,
    audit,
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

const decide = (
  over: Partial<{
    intent_id: string;
    event_version: number;
    participant_id: string;
    check_in_id: string;
    outcome: 'PRESENT' | 'ABSENT';
    reason: string;
    expected_version: number;
  }> = {},
) => ({
  intent_id: 'intent-decide-1',
  organization_id: ORG,
  event_version: 2,
  participant_id: PARTICIPANT,
  check_in_id: 'ci-1',
  outcome: 'PRESENT' as const,
  reason: 'Checked in at the door',
  expected_version: 0,
  ...over,
});

const decider = actor('decider-1', 'alumni.event.attendance');

describe('FR-011 attendance is decided from check-in evidence with retained history', () => {
  it('FR-011 records present with reason and version; a replayed intent answers the same decision', async () => {
    const { deps, decisions, audit } = makeDeps();
    const first = await recordAttendanceDecision(
      deps,
      ports,
      decider,
      EVENT,
      decide(),
    );
    expect(first).toMatchObject({
      outcome: 'PRESENT',
      reason: 'Checked in at the door',
      version: 1,
      supersedes_version: null,
      check_in_id: 'ci-1',
    });
    const again = await recordAttendanceDecision(
      deps,
      ports,
      decider,
      EVENT,
      decide(),
    );
    expect(again.id).toBe(first.id);
    expect(decisions).toHaveLength(1);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'alumni.event.attendance.decided',
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
  });

  it('FR-011 registration alone cannot mark present or no-show', async () => {
    const { deps, decisions, registrations } = makeDeps();
    for (const outcome of ['PRESENT', 'ABSENT'] as const) {
      expect(
        await codeOf(
          recordAttendanceDecision(
            deps,
            ports,
            decider,
            EVENT,
            decide({
              intent_id: `intent-reg-${outcome}`,
              participant_id: REGISTERED_ONLY,
              outcome,
            }),
          ),
        ),
      ).toBe(ErrorCode.ALUMNI_EVENT_EVIDENCE_REQUIRED);
    }
    expect(registrations).not.toHaveBeenCalled();
    expect(decisions).toHaveLength(0);
  });

  it('FR-011 a wrong operator, event or version is denied', async () => {
    const { deps, decisions } = makeDeps();
    const checkInOperator = actor('operator-1', 'alumni.event.operate');
    expect(
      await codeOf(
        recordAttendanceDecision(deps, ports, checkInOperator, EVENT, decide()),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(
      await codeOf(
        recordAttendanceDecision(
          deps,
          ports,
          decider,
          OTHER_EVENT,
          decide({ intent_id: 'intent-ev' }),
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        recordAttendanceDecision(
          deps,
          ports,
          decider,
          EVENT,
          decide({ intent_id: 'intent-v', event_version: 1 }),
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    await recordAttendanceDecision(deps, ports, decider, EVENT, decide());
    expect(
      await codeOf(
        recordAttendanceDecision(
          deps,
          ports,
          decider,
          EVENT,
          decide({
            intent_id: 'intent-stale',
            outcome: 'ABSENT',
            expected_version: 0,
          }),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(decisions).toHaveLength(1);
  });

  it('FR-011 corrected evidence forces reassessment and the new decision is a separate version with history retained', async () => {
    const { deps, decisions, checkIns } = makeDeps();
    await recordAttendanceDecision(deps, ports, decider, EVENT, decide());
    checkIns.push({
      tenant_id: T,
      organization_id: ORG,
      id: 'ci-2',
      event_id: EVENT,
      event_version: 2,
      participant_id: PARTICIPANT,
      corrects_id: 'ci-1',
    });
    // Deciding again from the superseded item is refused.
    expect(
      await codeOf(
        recordAttendanceDecision(
          deps,
          ports,
          decider,
          EVENT,
          decide({ intent_id: 'intent-old', expected_version: 1 }),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    const reassessed = await recordAttendanceDecision(
      deps,
      ports,
      decider,
      EVENT,
      decide({
        intent_id: 'intent-reassess',
        check_in_id: 'ci-2',
        outcome: 'ABSENT',
        reason: 'Disputed: left before start',
        expected_version: 1,
      }),
    );
    expect(reassessed).toMatchObject({
      version: 2,
      supersedes_version: 1,
      outcome: 'ABSENT',
      check_in_id: 'ci-2',
    });
    expect(decisions.map((row) => [row.version, row.outcome])).toEqual([
      [1, 'PRESENT'],
      [2, 'ABSENT'],
    ]);
    expect(checkIns.find((row) => row.id === 'ci-1')).toBeDefined();
  });

  it('FR-011 attendance creates no survey, media or communication permission', async () => {
    const { deps } = makeDeps();
    const result = await recordAttendanceDecision(
      deps,
      ports,
      decider,
      EVENT,
      decide(),
    );
    expect(result.derived_permissions).toEqual({
      media: false,
      feedback: false,
      messaging: false,
    });
  });

  it('FR-011 a refused decision is audited by code without the participant', async () => {
    const { deps, audit } = makeDeps();
    await codeOf(
      recordAttendanceDecision(
        deps,
        ports,
        decider,
        EVENT,
        decide({ participant_id: REGISTERED_ONLY }),
      ),
    );
    const logged = JSON.stringify(audit.logAwait.mock.calls);
    expect(logged).toContain(ErrorCode.ALUMNI_EVENT_EVIDENCE_REQUIRED);
    expect(logged).not.toContain(REGISTERED_ONLY);
  });
});
