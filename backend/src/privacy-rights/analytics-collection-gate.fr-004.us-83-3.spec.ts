import { assertAnalyticsCollectionAdmitted } from './analytics-collection-gate.helper';
import { AnalyticsEngagementController } from '../analytics/analytics-engagement.controller';

describe('FR-004 / US-83.3 the onboarding event route is denied while the analytics inventory is disabled', () => {
  it('refuses with the registered disabled-operation code even when a provider key is present', () => {
    expect(() =>
      assertAnalyticsCollectionAdmitted({
        POSTHOG_KEY: 'k',
        ANALYTICS_KEY: 'k',
      }),
    ).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'RELEASE.OPERATION.DISABLED',
        }),
      }),
    );
  });

  it('the controller persists nothing and the user flow outcome is a typed refusal', () => {
    const stats = { trackOnboardingEvent: jest.fn() };
    const controller = new AnalyticsEngagementController(
      stats as never,
      {} as never,
    );
    expect(() =>
      controller.trackOnboardingEvent(
        { sub: 'u', tenant_id: 't' } as never,
        { event: 'step_completed' } as never,
      ),
    ).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'RELEASE.OPERATION.DISABLED',
        }),
      }),
    );
    expect(stats.trackOnboardingEvent).not.toHaveBeenCalled();
  });
});
