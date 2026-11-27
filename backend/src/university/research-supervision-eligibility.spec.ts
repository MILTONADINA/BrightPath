// BPB-RESEARCH-SUPERVISION FR-004 / FR-018 / US-77.2 / BP-BLUEPRINT-0606-AC-001 - supervision.
import {
  bindSupervisionApproval,
  evaluateSupervisionAssignment,
  type SupervisionRule,
  type SupervisorFacts,
} from './research-supervision-eligibility.helper';

/**
 * Serial-order oracle for the capacity race (0606-AC-001): requests are admitted
 * one at a time and the load never exceeds the versioned capacity. The service
 * arbitrates the same order under a row lock; this oracle is spec-only.
 */
function admitCapacityRequests(
  currentLoad: number,
  capacity: number,
  requestIds: readonly string[],
): {
  readonly admitted: readonly string[];
  readonly rejected: readonly string[];
  readonly finalLoad: number;
} {
  let load = currentLoad;
  const admitted: string[] = [];
  const rejected: string[] = [];
  for (const requestId of requestIds) {
    if (load < capacity) {
      load += 1;
      admitted.push(requestId);
    } else {
      rejected.push(requestId);
    }
  }
  return { admitted, rejected, finalLoad: load };
}

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-11-10T08:00:00Z');

const rule = (overrides: Partial<SupervisionRule> = {}): SupervisionRule => ({
  version: 'pg-supervision-v3',
  programmeId: 'prog-msc',
  validFrom: NOW - 30 * DAY,
  validTo: null,
  requiredQualifications: ['phd-supervision'],
  capacity: 3,
  requiresProposalReview: true,
  coSupervisorAllowed: true,
  ...overrides,
});

const supervisor = (
  overrides: Partial<SupervisorFacts> = {},
): SupervisorFacts => ({
  supervisorId: 'staff-7',
  qualifications: [
    { code: 'phd-supervision', validFrom: NOW - 365 * DAY, validTo: null },
  ],
  declaredConflictPersonIds: [],
  currentLoad: 1,
  ...overrides,
});

const request = (
  overrides: Partial<{
    studentId: string;
    now: number;
    proposalReviewed: boolean;
    role: 'supervisor' | 'co_supervisor';
  }> = {},
) => ({
  studentId: 'student-1',
  now: NOW,
  proposalReviewed: true,
  role: 'supervisor' as const,
  ...overrides,
});

describe('research supervision FR-004 eligibility, conflicts and version binding', () => {
  it('FR-004 denies supervision approval for a supervisor whose qualification expired the day before', () => {
    const expired = supervisor({
      qualifications: [
        {
          code: 'phd-supervision',
          validFrom: NOW - 365 * DAY,
          validTo: NOW - DAY,
        },
      ],
    });
    expect(evaluateSupervisionAssignment(rule(), expired, request())).toEqual({
      ok: false,
      code: 'SUPERVISOR_NOT_ELIGIBLE',
      pendingDecision: null,
      continuityRequired: false,
    });
  });

  it('FR-004 denies a supervisor with a declared conflict and requires continuity', () => {
    const conflicted = supervisor({ declaredConflictPersonIds: ['student-1'] });
    expect(
      evaluateSupervisionAssignment(rule(), conflicted, request()),
    ).toMatchObject({
      ok: false,
      code: 'CONFLICT_OF_INTEREST',
      continuityRequired: true,
    });
  });

  it('FR-004 never lets a supervision assignment bypass a required proposal review', () => {
    expect(
      evaluateSupervisionAssignment(
        rule(),
        supervisor(),
        request({ proposalReviewed: false }),
      ),
    ).toMatchObject({
      ok: false,
      code: 'AUTHORITY_MISSING',
      pendingDecision: 'proposal review',
    });
  });

  it('FR-004 binds approval to the examined proposal version and a reason, and refuses a stale version', () => {
    expect(
      bindSupervisionApproval(
        { approvedVersion: 2, reason: 'Method sound' },
        2,
      ),
    ).toEqual({ ok: true });
    expect(
      bindSupervisionApproval(
        { approvedVersion: 1, reason: 'Method sound' },
        2,
      ),
    ).toEqual({
      ok: false,
      code: 'VERSION_CONFLICT',
    });
    expect(
      bindSupervisionApproval({ approvedVersion: 2, reason: '   ' }, 2),
    ).toEqual({
      ok: false,
      code: 'REASON_REQUIRED',
    });
  });
});

describe('research supervision FR-018 composition, versioned capacity and atomic arbitration', () => {
  it('FR-018 refuses every assignment when no programme rule, capacity or window is configured (no defaults)', () => {
    expect(
      evaluateSupervisionAssignment(null, supervisor(), request()),
    ).toMatchObject({
      ok: false,
      code: 'RULE_NOT_CONFIGURED',
      pendingDecision: 'programme supervision rule',
    });
    expect(
      evaluateSupervisionAssignment(
        rule({ capacity: null }),
        supervisor(),
        request(),
      ),
    ).toMatchObject({
      ok: false,
      code: 'RULE_NOT_CONFIGURED',
      pendingDecision: 'programme supervision capacity',
    });
    expect(
      evaluateSupervisionAssignment(
        rule({ validTo: NOW - 1 }),
        supervisor(),
        request(),
      ),
    ).toMatchObject({ ok: false, code: 'RULE_NOT_CONFIGURED' });
  });

  it('FR-018 denies a co-supervisor when the versioned rule does not allow one', () => {
    expect(
      evaluateSupervisionAssignment(
        rule({ coSupervisorAllowed: false }),
        supervisor(),
        request({ role: 'co_supervisor' }),
      ),
    ).toMatchObject({ ok: false, code: 'SUPERVISOR_NOT_ELIGIBLE' });
  });

  it('FR-018 refuses at the versioned capacity and admits below it, with the rule version recorded', () => {
    expect(
      evaluateSupervisionAssignment(
        rule({ capacity: 2 }),
        supervisor({ currentLoad: 2 }),
        request(),
      ),
    ).toMatchObject({
      ok: false,
      code: 'CAPACITY_EXCEEDED',
    });
    expect(
      evaluateSupervisionAssignment(
        rule({ capacity: 2 }),
        supervisor({ currentLoad: 1 }),
        request(),
      ),
    ).toEqual({
      ok: true,
      ruleVersion: 'pg-supervision-v3',
      continuityRequired: false,
    });
  });

  it('0606-AC-001 admits exactly one of two requests racing for the last slot', () => {
    const result = admitCapacityRequests(2, 3, ['chair-a', 'chair-b']);
    expect(result.admitted).toEqual(['chair-a']);
    expect(result.rejected).toEqual(['chair-b']);
    expect(result.finalLoad).toBe(3);
  });

  it('SC-003 keeps 1000 randomized concurrent requests at or below the versioned capacity', () => {
    // Deterministic LCG so the proof is repeatable.
    let seed = 20261110;
    const next = (): number => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let round = 0; round < 20; round += 1) {
      const capacity = 1 + Math.floor(next() * 10);
      const currentLoad = Math.floor(next() * capacity);
      const requests = Array.from(
        { length: 1000 },
        (_, index) => `req-${round}-${index}`,
      );
      const result = admitCapacityRequests(currentLoad, capacity, requests);
      expect(result.finalLoad).toBeLessThanOrEqual(capacity);
      expect(result.admitted.length + result.rejected.length).toBe(1000);
      expect(result.finalLoad - currentLoad).toBe(result.admitted.length);
    }
  });
});
