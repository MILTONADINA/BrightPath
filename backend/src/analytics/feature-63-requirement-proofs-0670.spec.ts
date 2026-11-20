import {
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { AdvancedAnalyticsController } from './advanced-analytics.controller';
import { AnalyticsRiskController } from './analytics-risk.controller';
import { AnalyticsRiskService } from './analytics-risk.service';
import { computeAtRiskStudents } from './engagement-risk.util';
import { evaluateEngagementUse } from './lms-analytics-policy-guard.helper';
import {
  SupportCueState,
  findForbiddenFields,
} from './lms-analytics-recognition.helper';
import {
  StoredIndicatorValue,
  SupportCueGenerationService,
  SupportCueGenerationStore,
} from './support-cue-generation.service';
import {
  CueScope,
  SupportCueRow,
  SupportCuesService,
} from './support-cues.service';

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const SCOPE: CueScope = { tenantId: TENANT, organizationId: ORG };
const REVIEWER = '40000000-0000-4000-8000-000000000001';
const OUTSIDER = '40000000-0000-4000-8000-000000000009';
const STUDENT = 'a0000000-0000-4000-8000-000000000001';
const VALUE_PARTIAL = 'b0000000-0000-4000-8000-000000000001';
const VALUE_EMPTY = 'b0000000-0000-4000-8000-000000000002';
const NOW = new Date('2026-11-10T09:00:00Z');

/** DB boundary: records every method called so side effects can be asserted. */
class CueStore implements SupportCueGenerationStore {
  calls: string[] = [];
  rows: SupportCueRow[] = [];
  reviewedAt: Date | null = null;
  values = new Map<string, StoredIndicatorValue>([
    [
      VALUE_PARTIAL,
      {
        studentId: STUDENT,
        completeness: {
          present: ['submissions_on_time'],
          missing: ['forum_posts'],
          stale: [],
        },
      },
    ],
    [
      VALUE_EMPTY,
      {
        studentId: STUDENT,
        completeness: { present: [], missing: ['forum_posts'], stale: [] },
      },
    ],
  ]);

  async insertCue(_s: CueScope, row: SupportCueRow) {
    this.calls.push('insertCue');
    this.rows.push(row);
  }
  async findCue(_s: CueScope, id: string) {
    this.calls.push('findCue');
    const row = this.rows.find((r) => r.id === id);
    return row ? { ...row } : null;
  }
  async isReviewerForLeaf(_s: CueScope, actor: string) {
    this.calls.push('isReviewerForLeaf');
    return actor === REVIEWER;
  }
  async findReviewQueue() {
    return [];
  }
  async countOpen() {
    return 0;
  }
  async findIndicatorValue(_s: CueScope, id: string) {
    this.calls.push('findIndicatorValue');
    return this.values.get(id) ?? null;
  }
  async findByIntent(_s: CueScope, intent: string) {
    this.calls.push('findByIntent');
    return this.rows.find((r) => r.intentId === intent) ?? null;
  }
  async applyTransition(
    _s: CueScope,
    id: string,
    from: SupportCueState,
    to: SupportCueState,
    reviewer: string | null,
  ) {
    this.calls.push('applyTransition');
    const row = this.rows.find((r) => r.id === id);
    if (!row || row.state !== from) return false;
    row.state = to;
    row.reviewedBy = reviewer;
    row.reviewedAt = NOW;
    return true;
  }
}

describe('feature 63 requirement BP-BLUEPRINT-0670-001', () => {
  it('BP-BLUEPRINT-0670-001 FR-005: a cue carries reason codes, sources, completeness limits and starts SUGGESTED; only a human CONFIRM or DISMISS closes it, NEEDS_INFO keeps it UNDER_REVIEW, each recorded with actor and time', async () => {
    const store = new CueStore();
    const generation = new SupportCueGenerationService(store);
    const cues = new SupportCuesService(store);

    const confirmCue = await generation.generateFromIndicatorValue(
      SCOPE,
      REVIEWER,
      {
        valueId: VALUE_PARTIAL,
        intentId: 'c0000000-0000-4000-8000-000000000001',
      },
    );
    const dismissCue = await generation.generateFromIndicatorValue(
      SCOPE,
      REVIEWER,
      {
        valueId: VALUE_PARTIAL,
        intentId: 'c0000000-0000-4000-8000-000000000002',
      },
    );
    expect(confirmCue.state).toBe('SUGGESTED');
    const stored = store.rows[0];
    expect(stored.reasonCodes.length).toBeGreaterThan(0);
    expect(stored.sources).toEqual(['submissions_on_time']);
    expect(stored.missingSources).toEqual(['forum_posts']);
    expect(stored.limits.trim().length).toBeGreaterThan(0);
    expect(stored).toMatchObject({ state: 'SUGGESTED', reviewedBy: null });

    // A person outside the leaf cannot move the cue at all.
    await expect(
      cues.reviewCue(SCOPE, OUTSIDER, confirmCue.cueId, 'CONFIRM', NOW),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(store.rows[0].state).toBe('SUGGESTED');

    // NEEDS_INFO keeps the cue UNDER_REVIEW and is not a terminal state.
    await expect(
      cues.reviewCue(SCOPE, REVIEWER, confirmCue.cueId, 'NEEDS_INFO', NOW),
    ).resolves.toMatchObject({ state: 'UNDER_REVIEW' });
    expect(store.rows[0].state).toBe('UNDER_REVIEW');

    // Only CONFIRM reaches CONFIRMED_BY_HUMAN and only DISMISS reaches DISMISSED.
    await expect(
      cues.reviewCue(SCOPE, REVIEWER, confirmCue.cueId, 'CONFIRM', NOW),
    ).resolves.toEqual({ state: 'CONFIRMED_BY_HUMAN', reviewedAt: NOW });
    await expect(
      cues.reviewCue(SCOPE, REVIEWER, dismissCue.cueId, 'DISMISS', NOW),
    ).resolves.toEqual({ state: 'DISMISSED', reviewedAt: NOW });
    expect(store.rows[0]).toMatchObject({
      state: 'CONFIRMED_BY_HUMAN',
      reviewedBy: REVIEWER,
      reviewedAt: NOW,
    });
    expect(store.rows[1]).toMatchObject({
      state: 'DISMISSED',
      reviewedBy: REVIEWER,
    });
    // A closed cue cannot be re-reviewed into the other terminal state.
    await expect(
      cues.reviewCue(SCOPE, REVIEWER, dismissCue.cueId, 'CONFIRM', NOW),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('BP-BLUEPRINT-0670-001 FR-006: low or incomplete engagement only ever yields a SUGGESTED cue; no at-risk state, high-impact input or learner/guardian notice is created, and a cue is never the sole basis', async () => {
    const store = new CueStore();
    const generation = new SupportCueGenerationService(store);

    // A learner with no activity at all gets no cue (absence is not a signal).
    await expect(
      generation.generateFromIndicatorValue(SCOPE, REVIEWER, {
        valueId: VALUE_EMPTY,
        intentId: 'c0000000-0000-4000-8000-000000000003',
      }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(store.rows).toHaveLength(0);

    // An incomplete trace writes exactly one SUGGESTED cue and nothing else.
    store.calls = [];
    await generation.generateFromIndicatorValue(SCOPE, REVIEWER, {
      valueId: VALUE_PARTIAL,
      intentId: 'c0000000-0000-4000-8000-000000000004',
    });
    expect(store.rows).toHaveLength(1);
    expect(store.rows[0].state).toBe('SUGGESTED');
    expect(store.calls.filter((c) => c.startsWith('insert'))).toEqual([
      'insertCue',
    ]);
    expect(store.calls).not.toContain('applyTransition');
    expect(findForbiddenFields(store.rows[0])).toEqual([]);
    expect(JSON.stringify(store.rows[0])).not.toMatch(/at.?risk|risk_?level/i);

    // The use policy denies every automatic high-impact use and notice.
    for (const useKind of [
      'AT_RISK_STATE',
      'SUSPENSION',
      'GRADE_CHANGE',
      'PLACEMENT',
      'REFERRAL',
      'FEE_ACTION',
      'LEARNER_NOTIFICATION',
      'GUARDIAN_NOTIFICATION',
    ] as const) {
      expect(
        evaluateEngagementUse({
          origin: 'AUTOMATIC',
          useKind,
          cueState: store.rows[0].state,
          hasIndependentEvidence: true,
        }),
      ).toEqual({ allowed: false, code: 'ENGAGEMENT_AUTOMATIC_USE_FORBIDDEN' });
    }
    // Even a human-confirmed cue cannot be the sole basis of a decision.
    expect(
      evaluateEngagementUse({
        origin: 'HUMAN_REVIEW',
        useKind: 'SUSPENSION',
        cueState: 'CONFIRMED_BY_HUMAN',
        hasIndependentEvidence: false,
      }),
    ).toEqual({ allowed: false, code: 'ENGAGEMENT_CUE_SOLE_BASIS' });
    // And an unconfirmed cue cannot feed any high-impact decision.
    expect(
      evaluateEngagementUse({
        origin: 'HUMAN_REVIEW',
        useKind: 'REFERRAL',
        cueState: 'SUGGESTED',
        hasIndependentEvidence: true,
      }),
    ).toEqual({
      allowed: false,
      code: 'ENGAGEMENT_HUMAN_CONFIRMATION_REQUIRED',
    });
  });

  it('BP-BLUEPRINT-0670-001 FR-007: the legacy at-risk routes return review-required cues only, with no riskLevel, riskScore or at-risk label, and the alert list maps to cue states', async () => {
    const authorizedRoleRows = [
      { role: 'teacher', organization_id: 'school-a' },
    ];
    const req = {
      user: { sub: 'u1', tenant_id: 't1' },
      authorizedRoleRows,
    } as never;

    // students-at-risk: the real legacy scorer output goes through the real route.
    const legacy = computeAtRiskStudents(
      [{ id: 's1', admission_number: 'A1', profiles: { full_name: 'Ada' } }],
      [{ student_id: 's1', _avg: { marks_obtained: 20 } }],
      [{ student_id: 's1', status: 'absent', _count: { _all: 9 } }],
    );
    expect(findForbiddenFields(legacy).length).toBeGreaterThan(0);
    const advanced = new AdvancedAnalyticsController({
      getStudentsAtRisk: async () => legacy,
    } as never);
    const atRisk = await advanced.getStudentsAtRisk(
      { sub: 'u1' } as never,
      req,
    );
    expect(atRisk).toHaveLength(1);
    expect(atRisk[0].cue.state).toBe('SUGGESTED');
    expect(JSON.stringify(atRisk)).not.toMatch(
      /riskScore|riskLevel|risk_score|risk_level|"high"/,
    );

    // calculate-bulk: a legacy scored row is relabelled, never shown as a level.
    const risk = new AnalyticsRiskController({
      calculateBulk: async () => [
        {
          student_id: 's1',
          risk_score: 80,
          risk_level: 'high',
          factors: [
            {
              factor: 'attendance',
              weight: 0.5,
              description: 'Attendance 40%',
            },
          ],
          calculated_at: NOW.toISOString(),
        },
      ],
    } as never);
    const bulk = await risk.calculateBulk({ studentIds: ['s1'] } as never, req);
    expect(bulk[0].cue?.state).toBe('SUGGESTED');
    expect(JSON.stringify(bulk)).not.toMatch(
      /risk_score|risk_level|riskLevel|"high"/,
    );

    // A response that does carry a level is refused at the route boundary.
    const leaking = new AnalyticsRiskController({
      listAlerts: async () => ({ data: [{ riskLevel: 'high' }], meta: {} }),
    } as never);
    await expect(leaking.listAlerts({}, req)).rejects.toBeInstanceOf(
      InternalServerErrorException,
    );

    // Stored risk_alerts rows become cues: no severity, never CONFIRMED_BY_HUMAN.
    const prisma = {
      profiles: { findUnique: jest.fn() },
      risk_alerts: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'a0000000-0000-4000-8000-000000000001',
            tenant_id: 't1',
            student_id: 's1',
            alert_type: 'attendance',
            severity: 'critical',
            title: 'Student at risk',
            description: 'High risk of failing',
            is_acknowledged: false,
            is_resolved: false,
            created_at: NOW,
          },
        ]),
        findFirst: jest.fn(),
      },
      students: { findMany: jest.fn() },
    };
    const alerts = await new AnalyticsRiskService(prisma as never).listAlerts(
      'u1',
      undefined,
      {
        tenantId: 't1',
        userId: 'u1',
        authorizedRoleRows,
        organizationScope: { tenantWide: false, organizationIds: ['school-a'] },
      } as never,
      { limit: 10 },
    );
    expect(alerts.data[0]).toMatchObject({
      state: 'SUGGESTED',
      reviewRequired: true,
    });
    expect(JSON.stringify(alerts)).not.toMatch(
      /severity|critical|at risk|High risk/i,
    );
  });
});
