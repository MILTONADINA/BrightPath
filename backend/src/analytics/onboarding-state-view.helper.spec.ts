import { toOnboardingStateView } from './onboarding-state-view.helper';

describe('toOnboardingStateView', () => {
  it('returns step indices as integers, matching what the client sent', () => {
    const view = toOnboardingStateView({
      id: 'r1',
      completed_steps: ['0', '2', '10'],
      metadata: {},
    });
    expect(view.completed_steps).toEqual([0, 2, 10]);
  });

  it('removes server replay bookkeeping but keeps client metadata', () => {
    const view = toOnboardingStateView({
      completed_steps: [],
      metadata: { source: 'wizard', applied_correlation_ids: ['a', 'b'] },
    });
    expect(view.metadata).toEqual({ source: 'wizard' });
  });

  it.each([null, [], 'text', 5])('maps non-object metadata %p to {}', (m) => {
    expect(
      toOnboardingStateView({ completed_steps: [], metadata: m }).metadata,
    ).toEqual({});
  });

  it('leaves absent fields absent', () => {
    expect(toOnboardingStateView({ id: 'r1' })).toEqual({ id: 'r1' });
  });
});
