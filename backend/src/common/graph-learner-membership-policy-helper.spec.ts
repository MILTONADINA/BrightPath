import {
  HANDOVER_DOWNLOAD_WARNING,
  LEARNER_MEMBERSHIP_REFUSALS,
  REENTRY_REVALIDATION_PASSED,
  ReentryFacts,
  batchStatusFrom,
  decisionStatusFor,
  evaluateAppealReviewer,
  evaluateAutomaticProgression,
  evaluateAwardEligibility,
  evaluateBatchItem,
  evaluateCohortCapacity,
  evaluateCompletionSideConditions,
  evaluateDecisionBinding,
  evaluateHandoverPacket,
  evaluatePolicyInForce,
  evaluateReentry,
  evaluateTransferInPacket,
  evaluateTransitionSource,
  evidenceGaps,
  findNonOpaqueAuditFacts,
  grantsDestinationAccess,
  impliedLifecycleRecords,
  isForbiddenPacketField,
  isTransferCompleted,
  mayReadDecisionReason,
  nextTransferState,
  normalizeLearnerName,
  planBatchResume,
  reconcileLifecycleCoverage,
  summariseBatch,
  transferStageTracker,
} from './graph-learner-membership-policy-helper';

describe('graph-learner-membership-policy-helper', () => {
  describe('lifecycle coverage', () => {
    it('never reports complete and always lists unmapped requirements', () => {
      const r = reconcileLifecycleCoverage(['promotion', 'probation']);
      expect(r.mapped).toEqual(['promotion']);
      expect(r.missing).toEqual(
        expect.arrayContaining(['repeat', 'standing', 'deferral', 'probation']),
      );
      expect(r.missing).not.toContain('promotion');
      expect(r.complete).toBe(false);
      expect(r.claimsProbationCoverage).toBe(false);
      expect(impliedLifecycleRecords('promotion')).toEqual([]);
    });
  });

  it('maps refusals to registered status codes', () => {
    expect(LEARNER_MEMBERSHIP_REFUSALS.capability_not_granted).toEqual({
      status: 403,
      code: 'PROGRESSION.CAPABILITY.NOT_GRANTED',
    });
    expect(LEARNER_MEMBERSHIP_REFUSALS.resource_not_found.status).toBe(404);
    expect(LEARNER_MEMBERSHIP_REFUSALS.intent_reused.status).toBe(409);
  });

  it('never progresses automatically from evidence signals', () => {
    expect(evaluateAutomaticProgression({ score: 100, gpa: 4 })).toEqual({
      transition: null,
      automatic: false,
      reason: 'human_decision_required',
    });
  });

  describe('evaluateDecisionBinding', () => {
    const full = {
      kind: 'promote',
      decidedBy: 'u1',
      policyVersionId: 'p1',
      evidenceSnapshotRef: 'e1',
      conflictCheckRef: 'c1',
      noticeRef: 'n1',
      appealRef: 'a1',
      reason: 'r',
    };
    it('accepts a fully bound decision', () => {
      expect(evaluateDecisionBinding(full)).toEqual({ ok: true });
    });
    it('names blank and null fields as missing', () => {
      expect(
        evaluateDecisionBinding({ ...full, reason: '  ', decidedBy: null }),
      ).toEqual({ ok: false, missing: ['decidedBy', 'reason'] });
    });
  });

  describe('evaluatePolicyInForce', () => {
    const on = new Date('2026-01-10');
    const policy = {
      status: 'approved',
      programmeType: 'school_level',
      effectiveFrom: new Date('2026-01-01'),
    };
    it('refuses missing, unsupported, draft and future policies', () => {
      expect(evaluatePolicyInForce(null, on)).toEqual({
        ok: false,
        reason: 'policy_missing',
      });
      expect(
        evaluatePolicyInForce({ ...policy, programmeType: 'tertiary' }, on),
      ).toEqual({ ok: false, reason: 'programme_unavailable' });
      expect(evaluatePolicyInForce({ ...policy, status: 'draft' }, on)).toEqual(
        { ok: false, reason: 'policy_not_current' },
      );
      expect(
        evaluatePolicyInForce(
          { ...policy, effectiveFrom: new Date('2026-02-01') },
          on,
        ),
      ).toEqual({ ok: false, reason: 'policy_not_current' });
    });
    it('accepts an approved in-force policy', () => {
      expect(evaluatePolicyInForce(policy, on)).toEqual({ ok: true });
    });
  });

  it('computes evidence gaps and decision status', () => {
    const gaps = evidenceGaps(
      ['a', 'b', 'c'],
      [
        { key: 'a', state: 'approved' },
        { key: 'b', state: 'contested' },
      ],
    );
    expect(gaps).toEqual(['b', 'c']);
    expect(decisionStatusFor('graduate', gaps, 'immediate')).toBe(
      'pending_prerequisites',
    );
    expect(decisionStatusFor('promote', gaps, 'batch')).toBe('approved');
    expect(decisionStatusFor('graduate', [], 'immediate')).toBe('effective');
  });

  describe('evaluateAwardEligibility', () => {
    const components = [{ key: 'exam', state: 'approved' }];
    it('refuses unsupported programmes and missing rules', () => {
      expect(
        evaluateAwardEligibility({
          programmeType: 'tvet',
          ruleComponents: ['exam'],
          components,
        }),
      ).toEqual({
        outcome: 'refused',
        issuesAward: false,
        reason: 'programme_unavailable',
      });
      expect(
        evaluateAwardEligibility({
          programmeType: 'school_level',
          ruleComponents: null,
          components,
          citedThresholds: { credits: 120 },
        }),
      ).toEqual({
        outcome: 'refused',
        issuesAward: false,
        reason: 'policy_missing',
      });
    });
    it('keeps pending on gaps and freezes components when eligible', () => {
      expect(
        evaluateAwardEligibility({
          programmeType: 'school_level',
          ruleComponents: ['exam', 'project'],
          components,
        }),
      ).toEqual({
        outcome: 'pending_prerequisites',
        issuesAward: false,
        gaps: ['project'],
      });
      expect(
        evaluateAwardEligibility({
          programmeType: 'school_level',
          ruleComponents: ['exam'],
          components,
        }),
      ).toEqual({
        outcome: 'eligible',
        issuesAward: false,
        frozenComponents: ['exam'],
      });
    });
  });

  it('evaluates transition sources and capacity', () => {
    expect(evaluateTransitionSource(null)).toEqual({
      outcome: 'refused',
      reason: 'resource_not_found',
    });
    expect(evaluateTransitionSource({ status: 'closed' })).toEqual({
      outcome: 'refused',
      reason: 'transition_conflict',
    });
    expect(evaluateTransitionSource({ status: 'active' })).toEqual({
      outcome: 'apply',
    });
    expect(
      evaluateCohortCapacity({ capacity: 2, activeMemberships: 2 }),
    ).toEqual({ ok: false, reason: 'capacity_exceeded' });
    expect(
      evaluateCohortCapacity({ capacity: 3, activeMemberships: 1 }),
    ).toEqual({ ok: true, remaining: 1 });
  });

  it('never blocks completion on debt or library custody', () => {
    expect(
      evaluateCompletionSideConditions({
        unrelatedDebt: true,
        libraryCustodyOpen: true,
      }),
    ).toEqual({ blockers: [], alumniArtefacts: [], invoices: [] });
  });

  it('refuses an appeal reviewed by the decider', () => {
    expect(
      evaluateAppealReviewer({
        kind: 'appeal_outcome',
        reviewerId: 'u1',
        decidedBy: 'u1',
      }),
    ).toEqual({ ok: false, reason: 'appeal_same_reviewer' });
    expect(
      evaluateAppealReviewer({
        kind: 'appeal_outcome',
        reviewerId: 'u2',
        decidedBy: 'u1',
      }),
    ).toEqual({ ok: true });
    expect(
      evaluateAppealReviewer({
        kind: 'promote',
        reviewerId: 'u1',
        decidedBy: 'u1',
      }),
    ).toEqual({ ok: true });
  });

  it('projects decision reasons only to permitted viewers', () => {
    const base = {
      viewerId: 'v',
      decidedBy: 'd',
      holdsReasonsRead: false,
      holdsAppealReview: false,
    };
    expect(mayReadDecisionReason(base)).toBe(false);
    expect(mayReadDecisionReason({ ...base, viewerId: 'd' })).toBe(true);
    expect(mayReadDecisionReason({ ...base, holdsReasonsRead: true })).toBe(
      true,
    );
    expect(mayReadDecisionReason({ ...base, holdsAppealReview: true })).toBe(
      true,
    );
  });

  describe('evaluateReentry', () => {
    const ok: ReentryFacts = {
      learnerLiveAtLeaf: true,
      prior: { status: 'closed', closedReason: 'withdrawn' },
      hasActiveMembership: false,
      cohortPublishedAtLeaf: true,
      periodPublishedAtLeaf: true,
      capacity: { capacity: 5, activeMemberships: 1 },
      deciderIsLinkedGuardian: false,
    };
    it('creates a new membership without inheriting grants', () => {
      expect(evaluateReentry(ok)).toEqual({
        outcome: 'create_membership',
        reopensPrior: false,
        inheritedGrants: [],
        revalidated: REENTRY_REVALIDATION_PASSED,
      });
    });
    it.each<[Partial<ReentryFacts>, string, string]>([
      [{ learnerLiveAtLeaf: false }, 'identity', 'resource_not_found'],
      [{ deciderIsLinkedGuardian: true }, 'relationships', 'decider_conflict'],
      [{ prior: null }, 'prior', 'reentry_prior_invalid'],
      [
        { prior: { status: 'active', closedReason: 'withdrawn' } },
        'prior',
        'reentry_prior_invalid',
      ],
      [
        { prior: { status: 'closed', closedReason: null } },
        'prior',
        'reentry_prior_invalid',
      ],
      [{ hasActiveMembership: true }, 'prior', 'transition_conflict'],
      [{ cohortPublishedAtLeaf: false }, 'school', 'cohort_unavailable'],
      [{ periodPublishedAtLeaf: false }, 'period', 'cohort_unavailable'],
      [
        { capacity: { capacity: 1, activeMemberships: 1 } },
        'capacity',
        'capacity_exceeded',
      ],
    ])('refuses %j', (patch, failed, reason) => {
      expect(evaluateReentry({ ...ok, ...patch })).toEqual({
        outcome: 'refused',
        failed,
        reason,
      });
    });
  });

  describe('batch', () => {
    it('derives status from stored outcomes', () => {
      expect(batchStatusFrom(['succeeded', null])).toBe('interrupted');
      expect(batchStatusFrom(['succeeded', 'failed'])).toBe(
        'completed_with_failures',
      );
      expect(batchStatusFrom(['succeeded'])).toBe('completed');
    });
    it('resumes only items without an outcome in position order', () => {
      const items = [
        { itemIntentId: 'c', position: 3, outcome: null, effectId: null },
        { itemIntentId: 'a', position: 1, outcome: 'succeeded', effectId: 'e' },
        { itemIntentId: 'b', position: 2, outcome: null, effectId: null },
      ];
      const plan = planBatchResume(items);
      expect(plan.run.map((i) => i.itemIntentId)).toEqual(['b', 'c']);
      expect(plan.keep.map((i) => i.itemIntentId)).toEqual(['a']);
      expect(summariseBatch([...items, { outcome: 'failed' }])).toEqual({
        succeeded: 1,
        failed: 1,
        not_applied: 2,
      });
    });
    it('evaluates each batch item', () => {
      const base = {
        itemOutcome: null,
        decisionStatus: 'approved',
        policyStatus: 'approved',
        correctionOutcomes: [] as string[],
      };
      expect(evaluateBatchItem({ ...base, itemOutcome: 'failed' })).toEqual({
        outcome: 'skip_already_applied',
      });
      expect(evaluateBatchItem({ ...base, decisionStatus: 'draft' })).toEqual({
        outcome: 'fail',
        reasonClass: 'decision_not_approved',
      });
      expect(
        evaluateBatchItem({
          ...base,
          correctionOutcomes: ['upheld', 'amended'],
        }),
      ).toEqual({ outcome: 'fail', reasonClass: 'decision_corrected' });
      expect(
        evaluateBatchItem({ ...base, correctionOutcomes: ['revoked'] }),
      ).toEqual({ outcome: 'fail', reasonClass: 'decision_corrected' });
      expect(
        evaluateBatchItem({ ...base, policyStatus: 'superseded' }),
      ).toEqual({
        outcome: 'fail',
        reasonClass: 'policy_changed',
      });
      expect(evaluateBatchItem(base)).toEqual({ outcome: 'apply' });
    });
  });

  describe('transfer saga', () => {
    it('moves only along declared edges', () => {
      expect(
        nextTransferState('out', 'requested', 'source_decision', 'approve'),
      ).toBe('source_approved');
      expect(
        nextTransferState('in', 'staged', 'destination_decision', 'approve'),
      ).toBe('destination_accepted');
      expect(
        nextTransferState(
          'in',
          'handed_over',
          'handover',
          'destination_enrolled',
        ),
      ).toBeNull();
      expect(nextTransferState('sideways', 'requested', 'x', 'y')).toBeNull();
      expect(nextTransferState('out', 'unknown', 'x', 'y')).toBeNull();
    });
    it('compensates only non-terminal states', () => {
      expect(
        nextTransferState('out', 'source_closed', 'compensation', 'x'),
      ).toBe('compensated');
      expect(
        nextTransferState('out', 'completed', 'compensation', 'x'),
      ).toBeNull();
      expect(
        nextTransferState('out', 'compensated', 'compensation', 'x'),
      ).toBeNull();
    });
    it('grants destination access only when completed', () => {
      expect(isTransferCompleted('completed')).toBe(true);
      expect(grantsDestinationAccess('completed')).toBe(true);
      expect(grantsDestinationAccess('handed_over')).toBe(false);
    });
    it('tracks stage statuses', () => {
      const statuses = (d: string, s: string, b?: string | null) =>
        transferStageTracker(d, s, b).map((t) => t.status);
      expect(statuses('out', 'completed')).toEqual(Array(6).fill('done'));
      expect(statuses('out', 'source_refused')).toEqual([
        'done',
        'refused',
        'pending',
        'pending',
        'pending',
        'pending',
      ]);
      expect(statuses('in', 'destination_failed')[5]).toBe('failed');
      expect(statuses('out', 'compensated', 'destination_accepted')).toEqual([
        'done',
        'done',
        'done',
        'compensated',
        'compensated',
        'compensated',
      ]);
      expect(statuses('out', 'compensated')).toEqual([
        'done',
        ...Array(5).fill('compensated'),
      ]);
      expect(statuses('out', 'compensated', 'bogus')).toEqual([
        'done',
        ...Array(5).fill('compensated'),
      ]);
      expect(statuses('nowhere', 'whatever')).toEqual([
        'done',
        ...Array(5).fill('pending'),
      ]);
      expect(transferStageTracker('in', 'staged')[0].stage).toBe('request');
    });
  });

  describe('evaluateHandoverPacket', () => {
    const base = {
      fields: ['full_name'],
      approvedFields: new Set(['full_name', 'fee_balance']),
      resolvableFields: new Set(['full_name', 'fee_balance']),
      recipientConfirmationRef: 'rc',
      basisRef: 'b',
      expiresAt: new Date('2026-02-01'),
      now: new Date('2026-01-01'),
      irreversibleDownloadAcknowledged: true,
    };
    it('issues an approved packet', () => {
      expect(evaluateHandoverPacket(base)).toEqual({
        ok: true,
        fields: ['full_name'],
      });
      expect(HANDOVER_DOWNLOAD_WARNING).toMatch(/cannot be recalled/);
    });
    it.each([
      { recipientConfirmationRef: null },
      { basisRef: ' ' },
      { irreversibleDownloadAcknowledged: false },
      { expiresAt: new Date('2025-12-31') },
    ])('refuses unconfirmed recipient %#', (patch) => {
      expect(evaluateHandoverPacket({ ...base, ...patch })).toEqual({
        ok: false,
        reason: 'transfer_recipient_unconfirmed',
      });
    });
    it.each([
      { fields: [] },
      { fields: ['fee_balance'] },
      { fields: ['nickname'] },
      { fields: ['full_name'], resolvableFields: new Set<string>() },
    ])('refuses unapproved or forbidden fields %#', (patch) => {
      expect(evaluateHandoverPacket({ ...base, ...patch })).toEqual({
        ok: false,
        reason: 'transfer_packet_field_not_approved',
      });
    });
    it('classifies forbidden fields', () => {
      expect(isForbiddenPacketField('medical_notes')).toBe(true);
      expect(isForbiddenPacketField('full_name')).toBe(false);
    });
  });

  describe('transfer-in', () => {
    it('normalizes names', () => {
      expect(normalizeLearnerName('  Ama   KOFI ')).toBe('ama kofi');
    });
    it('refuses unmapped keys, stages or opens conflict', () => {
      expect(
        evaluateTransferInPacket({
          packetKeys: ['full_name', 'religion'],
          possibleDuplicate: false,
        }),
      ).toEqual({ outcome: 'refused', unmappedKeys: ['religion'] });
      expect(
        evaluateTransferInPacket({
          packetKeys: ['full_name'],
          possibleDuplicate: false,
        }),
      ).toEqual({ outcome: 'staged', createsLearner: false, merges: false });
      expect(
        evaluateTransferInPacket({
          packetKeys: ['date_of_birth'],
          possibleDuplicate: true,
        }),
      ).toEqual({ outcome: 'conflict', createsLearner: false, merges: false });
    });
  });

  it('flags non-opaque audit facts', () => {
    expect(
      findNonOpaqueAuditFacts({
        id: '0b8f6c1e-1234-4abc-9def-0123456789ab',
        kind: 'promote',
        n: 3,
        b: false,
        z: null,
        reason: 'failed the exam badly',
        obj: { x: 1 },
      }),
    ).toEqual(['reason', 'obj']);
  });
});
