import { FEATURE_FLAG_KEY, FeatureFlag } from './feature-flag.decorator';

describe('FeatureFlag decorator', () => {
  it('should export FEATURE_FLAG_KEY constant', () => {
    expect(FEATURE_FLAG_KEY).toBe('featureFlag');
  });

  it('should set metadata with the given feature key', () => {
    // Apply decorator to a test class method
    class TestController {
      @FeatureFlag('advanced-analytics')
      testMethod() {}
    }

    const metadata = Reflect.getMetadata(
      FEATURE_FLAG_KEY,
      TestController.prototype.testMethod,
    );
    expect(metadata).toBe('advanced-analytics');
  });

  it('should support different feature key values', () => {
    class TestController {
      @FeatureFlag('premium-reports')
      reports() {}

      @FeatureFlag('ai-grading')
      grading() {}
    }

    expect(
      Reflect.getMetadata(
        FEATURE_FLAG_KEY,
        TestController.prototype.reports,
      ),
    ).toBe('premium-reports');

    expect(
      Reflect.getMetadata(
        FEATURE_FLAG_KEY,
        TestController.prototype.grading,
      ),
    ).toBe('ai-grading');
  });
});
