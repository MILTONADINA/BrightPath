import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FEATURE_FLAG_KEY } from './feature-flag.decorator';
import { FeatureFlagsService } from './feature-flags.service';

/**
 * Guard that checks the @FeatureFlag() decorator.
 *
 * Must be placed AFTER SupabaseGuard so that `request.user` is populated.
 *
 * Usage at controller or handler level:
 * ```
 * @UseGuards(SupabaseGuard, FeatureFlagGuard)
 * @FeatureFlag('my-feature')
 * ```
 */
@Injectable()
export class FeatureFlagGuard implements CanActivate {
  private readonly logger = new Logger(FeatureFlagGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly featureFlagsService: FeatureFlagsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const featureKey = this.reflector.getAllAndOverride<string | undefined>(
      FEATURE_FLAG_KEY,
      [context.getHandler(), context.getClass()],
    );

    // No @FeatureFlag decorator — allow through
    if (!featureKey) return true;

    const request = context.switchToHttp().getRequest<{
      user?: { sub?: string; tenant_id?: string };
    }>();
    const tenantId = request.user?.tenant_id;

    const enabled = await this.featureFlagsService.isEnabled(
      featureKey,
      tenantId,
    );

    if (!enabled) {
      this.logger.warn(
        `Feature '${featureKey}' is disabled for tenant ${tenantId ?? 'unknown'}`,
      );
      throw new ForbiddenException(
        `Feature '${featureKey}' is not enabled for your organization`,
      );
    }

    return true;
  }
}
