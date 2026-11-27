import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiExcludeController, ApiNoContentResponse } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from './public.decorator';
import { AllowWithoutMfa } from './allow-without-mfa.decorator';
import { AuthHookSecretGuard } from './auth-hook-secret.guard';
import { AuthHookCallbackContractGuard } from './auth-hook-callback-contract.helper';
import { SecurityService } from '../security/security.service';
import { CeremonyReleaseGuard } from '../auth-ceremonies/ceremony-release.guard';
import { LoginAttemptHookDto } from './dto/auth-hook.dto';

export { LoginAttemptHookDto } from './dto/auth-hook.dto';

/**
 * Provider login-attempt hook: ABSENT from the release-1 baseline.
 *
 * O-05-3 (J-C10, J-C22): release 1 is BFF-native only, with no provider hook by
 * default. The earlier handler called `SecurityService.checkAndLockAccount` on
 * every reported failure, which counted failures per account regardless of
 * source, locked the profile and ended all of its sessions: a victim-lockout
 * lever (SECURITY_SPEC 1.2) that anyone naming a victim could pull.
 *
 * Now:
 *  - CeremonyReleaseGuard runs FIRST and denies the route with
 *    RELEASE.OPERATION.DISABLED. It is bound to no catalogue row, so no release
 *    profile or flag can admit it (fail closed), and the secret guard, DTO pipe
 *    and handler are never reached.
 *  - Even if a future profile re-admitted the route, a reported failure only
 *    records the attempt. It never calls checkAndLockAccount, never disables
 *    an account and never ends sessions. Durable budgets for the BFF password
 *    ceremony live in auth-ceremonies/password-login-budget.helper.ts; any
 *    administrative lock is a separate, audited, capability-gated operation.
 *
 * Feature 82 FR-010: after the secret check, AuthHookCallbackContractGuard
 * evaluates the full callback contract per request (publication, strict input,
 * provider authentication, bounded correlation id, idempotent replay via the
 * shared IdempotencyInterceptor, timestamp window) and each failure is its own
 * typed rejection. The explicit throttle pins the platform default tiers so an
 * environment override can never loosen this lockout-capable route.
 */
@ApiExcludeController()
@Controller('internal/auth-hooks')
@UseGuards(
  CeremonyReleaseGuard,
  AuthHookSecretGuard,
  AuthHookCallbackContractGuard,
)
export class AuthHookController {
  constructor(private readonly security: SecurityService) {}

  @Throttle({
    short: { ttl: 1000, limit: 5 },
    medium: { ttl: 10000, limit: 30 },
    long: { ttl: 60000, limit: 120 },
  })
  @Post('login-attempt')
  @Public()
  @AllowWithoutMfa()
  @HttpCode(204)
  @ApiNoContentResponse({ description: 'Attempt recorded; no body' })
  async recordLoginAttempt(@Body() dto: LoginAttemptHookDto): Promise<void> {
    const ip = dto.ip_address ?? 'unknown';
    // Recording only. No lockout, no session termination (O-05-3).
    await this.security.recordLoginAttempt(dto.user_id, ip, dto.success);
  }
}
