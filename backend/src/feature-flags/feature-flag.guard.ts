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

    // NOT APPLIED ANYWHERE (audited 2026-07-25). `@FeatureFlag(` appears only in
    // doc comments, this guard is in no @UseGuards and is not an APP_GUARD, so
    // this short-circuit fires on every request and the admin flag toggles
    // change no server behaviour.
    //
    // It is deliberately NOT blanket-wired, because doing so would DISABLE LIVE
    // FEATURES: FeatureFlagsCoreService.isEnabled resolves an unknown key to
    // `flag?.default_enabled ?? flag?.is_enabled ?? false` — i.e. false — and
    // most seeded flags are disabled (advanced-analytics, bulk-sms,
    // offline_packs, analytics_kpis, payments_webhooks all seed false in
    // supabase/migrations/20260207000007 and 20260402000001). Decorating their
    // endpoints would 403 features that work today, and any environment where
    // the seed never ran would 403 every gated route.
    //
    // Adopting this subsystem is a product decision — which features are
    // genuinely flag-gated, and what each flag's default should be — not an
    // audit fix. Until that decision, the honest state is: flags are metadata.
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
