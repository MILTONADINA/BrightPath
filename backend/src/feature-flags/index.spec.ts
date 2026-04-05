import {
  FeatureFlagsModule,
  FeatureFlagsService,
  FeatureFlagGuard,
  FeatureFlag,
  FEATURE_FLAG_KEY,
} from './index';

describe('feature-flags barrel exports', () => {
  it('should export FeatureFlagsModule', () => {
    expect(FeatureFlagsModule).toBeDefined();
  });

  it('should export FeatureFlagsService', () => {
    expect(FeatureFlagsService).toBeDefined();
  });

  it('should export FeatureFlagGuard', () => {
    expect(FeatureFlagGuard).toBeDefined();
  });

  it('should export FeatureFlag decorator', () => {
    expect(FeatureFlag).toBeDefined();
    expect(typeof FeatureFlag).toBe('function');
  });

  it('should export FEATURE_FLAG_KEY constant', () => {
    expect(FEATURE_FLAG_KEY).toBe('featureFlag');
  });
});
