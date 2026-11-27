// DC-1 (stage3 merge a39639c17): an attempt and its derived lateness fact are written by
// feature 65's LmsAttemptSubmitService; the journey reads the classification through
// latestLatenessClassification (a journey review fact first, else feature 65's derived fact).
import { LmsAttemptSubmitService } from '../../lms/lms-attempt-submit.service';
import {
  buildFakePrisma,
  seedPublishedAssignment,
} from '../../lms/lms-model-fake-prisma.spec-helper';
import { latestLatenessClassification } from './lms-assignment-attempt.helper';
import { INTENT } from './lms-assignment-journey.spec-helper';

const DUE = new Date('2026-11-20T11:00:00Z');

function setup() {
  const { prisma, tables } = buildFakePrisma();
  seedPublishedAssignment(tables);
  // The journey review-fact table is not part of the feature 65 fake; no review fact exists.
  (prisma as Record<string, unknown>).assignment_lateness_facts = {
    findFirst: jest.fn().mockResolvedValue(null),
  };
  return {
    prisma,
    tables,
    service: new LmsAttemptSubmitService(prisma as never),
  };
}

describe('US-64.4 lateness is recorded as facts, not penalties', () => {
  afterEach(() => jest.useRealTimers());

  it('work received after an interruption inside an extension records the extension and no penalty', async () => {
    jest.useFakeTimers({
      now: new Date(+DUE + 3600_000),
      doNotFake: ['nextTick', 'setImmediate'],
    });
    const { tables, service } = setup();
    tables.lms_assignment_policy_versions.rows.push({
      ...tables.lms_assignment_policy_versions.rows[0],
      id: 'pol-2',
      version: 2,
      kind: 'extension',
      due_instant: new Date(+DUE + 2 * 3600_000),
    });
    tables.lms_assignments.rows[0].policy_version = 2;
    const out = await service.submit(
      'u-student',
      'asg-1',
      { intent_id: INTENT, text: 'late but extended' } as never,
      'idem-1',
    );
    expect(out.attempt.state).toBe('submitted');
    expect(out.lateness).toMatchObject({
      is_late: false,
      extension_version: 2,
    });
    expect(tables.lms_lateness_consequences.rows).toHaveLength(0);
  });

  it('indeterminate network delay routes to review and is still accepted', async () => {
    // Work captured on the device before the deadline but received after it.
    jest.useFakeTimers({
      now: new Date(+DUE + 5 * 60_000),
      doNotFake: ['nextTick', 'setImmediate'],
    });
    const { prisma, tables, service } = setup();
    const out = await service.submit(
      'u-student',
      'asg-1',
      {
        intent_id: INTENT,
        text: 'w',
        client_captured_at: new Date(+DUE - 10 * 60_000).toISOString(),
      } as never,
      'idem-1',
    );
    // Accepted, recorded as a fact, and no penalty or consequence exists.
    expect(out.attempt.state).toBe('submitted');
    expect(tables.lms_lateness_consequences.rows).toHaveLength(0);
    // The database trigger bp_lms_scope_from_assignment stamps the school leaf on child rows.
    for (const row of tables.lms_lateness_facts.rows)
      row.organization_id = 'school-x';
    // FR-012: an indeterminate transfer delay MUST route to a typed review outcome. No
    // surviving implementation after DC-1 routes it (feature 65 derives is_late only, so the
    // journey reads LATE); left failing as a recorded cross-area gap.
    const scope = { tenantId: 'tenant-1', organizationId: 'school-x' };
    expect(
      await latestLatenessClassification(
        prisma as never,
        scope,
        out.attempt.id,
      ),
    ).toBe('REVIEW_REQUIRED');
  });
});
