import {
  FeatureFlagsModule,
  FeatureFlagsService,
  FeatureFlagGuard,
  FeatureFlag,
  FEATURE_FLAG_KEY,
} from './index';
import { FeatureFlagsModule as SourceModule } from './feature-flags.module';
import { FeatureFlagsService as SourceService } from './feature-flags.service';
import { FeatureFlagGuard as SourceGuard } from './feature-flag.guard';

describe('feature-flags barrel exports', () => {
  it('should export FeatureFlagsModule', () => {
    expect(FeatureFlagsModule).toBe(SourceModule);
  });

  it('should export FeatureFlagsService', () => {
    expect(FeatureFlagsService).toBe(SourceService);
  });

  it('should export FeatureFlagGuard', () => {
    expect(FeatureFlagGuard).toBe(SourceGuard);
  });

  it('should export FeatureFlag decorator', () => {
    expect(FeatureFlag).toBeDefined();
    expect(typeof FeatureFlag).toBe('function');
  });

  it('should export FEATURE_FLAG_KEY constant', () => {
    expect(FEATURE_FLAG_KEY).toBe('featureFlag');
  });
});
