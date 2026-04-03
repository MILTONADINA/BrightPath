import { SetMetadata } from '@nestjs/common';

export const FEATURE_FLAG_KEY = 'featureFlag';

/**
 * Decorator that gates a route behind a feature flag.
 *
 * If the feature is disabled for the requesting tenant, the guard returns 403.
 *
 * @example
 * @FeatureFlag('advanced-analytics')
 * @Get('dashboard')
 * getAdvancedDashboard() { ... }
 */
export const FeatureFlag = (featureKey: string) =>
  SetMetadata(FEATURE_FLAG_KEY, featureKey);
