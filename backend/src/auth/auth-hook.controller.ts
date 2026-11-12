import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiExcludeController, ApiNoContentResponse } from '@nestjs/swagger';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { Public } from './public.decorator';
import { AllowWithoutMfa } from './allow-without-mfa.decorator';
import { AuthHookSecretGuard } from './auth-hook-secret.guard';
import { SecurityService } from '../security/security.service';
import { CeremonyReleaseGuard } from '../auth-ceremonies/ceremony-release.guard';

export class LoginAttemptHookDto {
  /** auth.users id of the account the attempt was made against. */
  @IsUUID()
  user_id!: string;

  /** Whether the credential check succeeded. */
  @IsBoolean()
  success!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  ip_address?: string;
}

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
 */
@ApiExcludeController()
@Controller('internal/auth-hooks')
@UseGuards(CeremonyReleaseGuard, AuthHookSecretGuard)
export class AuthHookController {
  constructor(private readonly security: SecurityService) {}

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
