import { assessmentSubmissionMismatch } from './tvet-placement-assessment.helper';

describe('assessmentSubmissionMismatch', () => {
  it('names missing, unknown and duplicate components', () => {
    const components = [
      { component_key: 'site', required_roles: ['supervisor'], scale_kind: 'categorical', scale_values: ['yes'] },
      { component_key: 'hours', required_roles: ['learner'], scale_kind: 'categorical', scale_values: ['yes'] },
    ] as never;
    expect(
      assessmentSubmissionMismatch(components, 'supervisor', [
        { component_key: 'other', outcome: 'yes' },
        { component_key: 'other', outcome: 'yes' },
      ] as never),
    ).toMatchObject({
      missing_components: ['site'],
      unknown_components: ['other', 'other'],
      duplicate_components: ['other'],
    });
    expect(assessmentSubmissionMismatch(components, 'learner', [{ component_key: 'hours', outcome: 'yes' }] as never)).toBeNull();
  });
});
