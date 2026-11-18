import { decideResultMapping } from './graph-transcript-gpa-policy-helper';

describe('result mapping without a scale', () => {
  it('refuses a published result when no scale is in force', () => {
    const verdict = decideResultMapping({
      result: { id: 'result-1', state: 'published', value: '10', unit: 'percent' },
      scaleInForce: null,
      history: [],
      actorId: 'actor-1',
    });
    expect(verdict).toMatchObject({ ok: false, code: 'GRADING.SCALE.NOT_CONFIGURED' });
  });
});
