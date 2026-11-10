import {
  ANALYTICS_FIELD_DENIED,
  INDICATOR_VALUE_ALLOWLIST,
  RecognitionDefinitionFacts,
  SupportCuePolicyError,
  applyFieldAllowlist,
  buildSupportCueDraft,
  evaluateRecognitionPublication,
  findForbiddenFields,
  nextCueStateOnContest,
  nextCueStateOnReview,
} from '../analytics/lms-analytics-recognition.helper';

const NOW = new Date('2026-11-10T09:00:00Z');

function approvedDefinition(
  overrides: Partial<RecognitionDefinitionFacts> = {},
): RecognitionDefinitionFacts {
  return {
    approvedBy: 'approver-1',
    altText: 'Completed three reading tasks on time',
    effectiveFrom: new Date('2026-11-01T00:00:00Z'),
    effectiveTo: null,
    criteriaKind: 'completion',
    ...overrides,
  };
}

describe('graph lms-analytics-recognition policy', () => {
  it('BP-BLUEPRINT-0669-AC-001: Participation indicators never become a quality judgment', () => {
    // FR-002: quality, rank, percentile, sentiment and risk-level keys are forbidden in any response.
    expect(
      findForbiddenFields({
        values: [
          { value: 120, quality: 0.9 },
          { value: 3, rank: 2 },
        ],
        peers: { percentile_of_peers: 80, sentiment: 'positive' },
        riskLevel: 'high',
      }).sort(),
    ).toEqual([
      'peers.percentile_of_peers',
      'peers.sentiment',
      'riskLevel',
      'values[0].quality',
      'values[1].rank',
    ]);

    // FR-004: a refused field is denied and counted by name, never by value.
    const result = applyFieldAllowlist(
      { definitionId: 'd1', value: 120, quality: 0.9 },
      INDICATOR_VALUE_ALLOWLIST,
    );
    expect(result.kept).toEqual({ definitionId: 'd1', value: 120 });
    expect(result.denied).toEqual(['quality']);
    expect(ANALYTICS_FIELD_DENIED).toBe('analytics_field_denied');

    // FR-004: withdrawal of collection keeps nothing.
    const withdrawn = applyFieldAllowlist(
      { definitionId: 'd1', value: 120 },
      INDICATOR_VALUE_ALLOWLIST,
      true,
    );
    expect(withdrawn.kept).toEqual({});
    expect(withdrawn.denied).toEqual(['definitionId', 'value']);
  });

  it('BP-BLUEPRINT-0670-AC-001: Incomplete activity yields a reviewable cue, never an automatic at-risk state', () => {
    // FR-005: a cue is created SUGGESTED with reason codes, sources, missing sources and limits.
    const draft = buildSupportCueDraft({
      reasonCodes: ['FORUM_SOURCE_MISSING'],
      sources: ['assignments', 'materials'],
      missingSources: ['forum'],
      limits: 'Forum activity is missing for this period.',
    });
    expect(draft.state).toBe('SUGGESTED');
    expect(
      buildSupportCueDraft({
        reasonCodes: ['LEGACY_SIGNAL'],
        sources: [],
        missingSources: [],
        limits: 'Start-state check.',
      }).state,
    ).toBe('SUGGESTED');
    expect(findForbiddenFields(draft)).toEqual([]);

    // FR-005: only an authorised human outcome moves the cue.
    const underReview = nextCueStateOnReview(
      'SUGGESTED',
      'NEEDS_INFO',
      'teacher-1',
    );
    expect(underReview).toBe('UNDER_REVIEW');
    expect(nextCueStateOnReview(underReview, 'CONFIRM', 'teacher-1')).toBe(
      'CONFIRMED_BY_HUMAN',
    );
    expect(nextCueStateOnReview('UNDER_REVIEW', 'DISMISS', 'teacher-2')).toBe(
      'DISMISSED',
    );

    // FR-005: a review without a verified reviewer is refused.
    expect(() => nextCueStateOnReview('SUGGESTED', 'CONFIRM', null)).toThrow(
      SupportCuePolicyError,
    );
    // FR-005: a closed cue cannot be reviewed again.
    expect(() =>
      nextCueStateOnReview('DISMISSED', 'CONFIRM', 'teacher-1'),
    ).toThrow('support cue is DISMISSED; review is closed');

    // Edge case: confirmed cue reopened when the learner contests the value.
    expect(nextCueStateOnContest('CONFIRMED_BY_HUMAN')).toBe('UNDER_REVIEW');
    expect(() => nextCueStateOnContest('SUGGESTED')).toThrow(
      SupportCuePolicyError,
    );

    // FR-006: health, disability and safeguarding context may not feed a cue.
    expect(() =>
      buildSupportCueDraft({
        reasonCodes: ['LOW_ACTIVITY'],
        sources: ['safeguarding'],
        missingSources: [],
        limits: 'limits',
      }),
    ).toThrow('health, disability and safeguarding context may not feed a cue');
  });

  it('BP-BLUEPRINT-0671-AC-001: Recognition needs an approved accessible definition and is correctable', () => {
    // FR-008: a legacy is_public flag with no approved definition cannot publish.
    const legacy = {
      is_public: true,
      definition: null,
      awardingActorId: 'teacher-1',
    };
    expect(
      evaluateRecognitionPublication({
        definition: legacy.definition,
        awardingActorId: legacy.awardingActorId,
        consentCurrent: true,
        now: NOW,
      }),
    ).toEqual({ allowed: false, code: 'DEFINITION_NOT_APPROVED' });

    // FR-009: the approved, accessible definition with current consent publishes.
    expect(
      evaluateRecognitionPublication({
        definition: approvedDefinition(),
        awardingActorId: 'teacher-1',
        consentCurrent: true,
        now: NOW,
      }),
    ).toEqual({ allowed: true });

    // FR-009 negative cases: unapproved rule, self-approval, blank alt text, expired definition.
    const denied = (
      definition: RecognitionDefinitionFacts | null,
      consentCurrent = true,
    ) =>
      evaluateRecognitionPublication({
        definition,
        awardingActorId: 'teacher-1',
        consentCurrent,
        now: NOW,
      });
    expect(denied(approvedDefinition({ approvedBy: null }))).toEqual({
      allowed: false,
      code: 'DEFINITION_NOT_APPROVED',
    });
    expect(denied(approvedDefinition({ approvedBy: 'teacher-1' }))).toEqual({
      allowed: false,
      code: 'DEFINITION_NOT_APPROVED',
    });
    expect(denied(approvedDefinition({ altText: '   ' }))).toEqual({
      allowed: false,
      code: 'DEFINITION_NOT_APPROVED',
    });
    expect(
      denied(
        approvedDefinition({ effectiveTo: new Date('2026-11-09T00:00:00Z') }),
      ),
    ).toEqual({
      allowed: false,
      code: 'DEFINITION_NOT_APPROVED',
    });

    // FR-009: manipulative ranking and stale consent are denied.
    expect(denied(approvedDefinition({ criteriaKind: 'leaderboard' }))).toEqual(
      {
        allowed: false,
        code: 'RANKING_FORBIDDEN',
      },
    );
    expect(denied(approvedDefinition(), false)).toEqual({
      allowed: false,
      code: 'CONSENT_STALE',
    });
  });

  it('FR-002: the forbidden-field detector finds no field in a clean response', () => {
    expect(
      findForbiddenFields({
        definitionId: 'd1',
        value: 3,
        completeness: { present: ['forum'] },
      }),
    ).toEqual([]);
  });

  it('FR-006: a cue is never the basis of a decision and carries no at-risk field', () => {
    const draft = buildSupportCueDraft({
      reasonCodes: ['LOW_ACTIVITY'],
      sources: ['assignments'],
      missingSources: [],
      limits: 'Based on assignments only.',
    });
    expect(findForbiddenFields(draft)).toEqual([]);
    expect(Object.keys(draft).sort()).toEqual(
      ['limits', 'missingSources', 'reasonCodes', 'sources', 'state'].sort(),
    );
  });
});
