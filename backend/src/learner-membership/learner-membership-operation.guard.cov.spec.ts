import {
  LEGACY_MEMBERSHIP_ROUTES,
  LEGACY_TRANSITION_STATUS_VALUES,
  LegacyMembershipTransitionGuard,
  releaseOperationDisabled,
} from './learner-membership-operation.guard';

describe('learner membership operation guard gaps', () => {
  it('re-exports the legacy route table and the disabled release error', () => {
    expect(LEGACY_MEMBERSHIP_ROUTES.length).toBeGreaterThan(0);
    expect(LEGACY_TRANSITION_STATUS_VALUES).toBeDefined();
    expect(releaseOperationDisabled().message).toContain('not enabled');
  });

  it('ignores non-http contexts', () => {
    const guard = new LegacyMembershipTransitionGuard();
    const context = {
      getType: () => 'rpc',
      switchToHttp: () => ({ getRequest: () => ({}) }),
    };
    expect(guard.canActivate(context as never)).toBe(true);
  });
});
