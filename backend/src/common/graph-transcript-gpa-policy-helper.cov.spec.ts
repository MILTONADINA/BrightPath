import {
  decideBand,
  decideGpa,
  decideGpaProjectionAddress,
  decideResultMapping,
  decideTranscriptLabels,
  decideTranscriptMinimization,
} from './graph-transcript-gpa-policy-helper';

describe('result mapping without a scale', () => {
  it('refuses a published result when no scale is in force', () => {
    const verdict = decideResultMapping({
      result: {
        id: 'result-1',
        state: 'published',
        value: '10',
        unit: 'percent',
      },
      scaleInForce: null,
      history: [],
      actorId: 'actor-1',
    });
    expect(verdict).toMatchObject({
      ok: false,
      code: 'GRADING.SCALE.NOT_CONFIGURED',
    });
  });
});

describe('transcript and gpa policy remaining branches', () => {
  it('refuses a mapping with a blank actor', () => {
    const verdict = decideResultMapping({
      result: {
        id: 'result-1',
        state: 'published',
        value: '10',
        unit: 'percent',
      },
      scaleInForce: null,
      history: [],
      actorId: '   ',
    });
    expect(verdict).toMatchObject({
      ok: false,
      code: 'RESULT.MAPPING.ACTOR_REQUIRED',
    });
  });

  it('refuses a projection address when a source grade is not on the scale', () => {
    const verdict = decideGpaProjectionAddress({
      ruleVersionNo: 1,
      rule: { attempted_vs_earned: 'earned_credits' },
      scale: [],
      rows: [{ id: 'row-1', grade: 'Z', credits_earned: 3 } as never],
    });
    expect(verdict).toMatchObject({ ok: false, code: 'GPA.SOURCE.UNMAPPED' });
  });

  it('does not swallow an unexpected error from a collaborator', () => {
    expect(() =>
      decideBand(null as never, { value: '50', unit: 'percent' }),
    ).toThrow();
    expect(() =>
      decideGpa({ rule: { treatments: null } as never, scale: [], rows: [] }),
    ).toThrow(TypeError);
    expect(() =>
      decideTranscriptMinimization({
        source: {},
        approvedSchema: {
          issuer_id: 'issuer-1',
          schema_version: 1,
          allowed_fields: ['learner_name'],
        },
        requestedFields: 5 as never,
      }),
    ).toThrow(TypeError);
    expect(() => decideTranscriptLabels(null as never)).toThrow(TypeError);
  });
});
