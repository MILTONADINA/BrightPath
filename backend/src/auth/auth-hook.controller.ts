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
 * Attested login-attempt ingest — the missing half of account lockout.
 *
 * `checkAndLockAccount` counts failed `login_attempts` rows and locks the
 * profile, and SupabaseStrategy already refuses a locked account. But nothing
 * ever WROTE a failure: the only writer is POST /auth/session/login, which the
 * portal calls after a SUCCESSFUL sign-in and which hard-codes success:true. So
 * the lockout branch was unreachable and every tenant's configured
 * max_login_attempts was decoration.
 *
 * The backend cannot observe failures itself — Supabase Auth performs the
 * credential check. This endpoint lets the identity provider report them,
 * authenticated by a shared secret (AUTH_HOOK_SECRET) that no browser or app
 * holds. That distinction is the whole point: an unauthenticated
 * "user X failed to log in" endpoint would let anyone lock any account out of
 * the platform on demand.
 *
 * @Public + @AllowWithoutMfa because the caller is a machine with no BrightPath
 * JWT; AuthHookSecretGuard is what actually authenticates it, and it fails
 * closed when the secret is unset.
 *
 * Wire-up is an owner action: set AUTH_HOOK_SECRET and point the Supabase
 * password-verification auth hook at this path. Confirm the provider's payload
 * field names when enabling and map them to this DTO if they differ — the DTO
 * is deliberately our own shape rather than an assumed provider schema.
 * Until then ENFORCEMENT.lockout reports false rather than claiming protection.
 */
@ApiExcludeController()
@Controller('internal/auth-hooks')
@UseGuards(AuthHookSecretGuard)
export class AuthHookController {
  constructor(private readonly security: SecurityService) {}

  @Post('login-attempt')
  @Public()
  @AllowWithoutMfa()
  @HttpCode(204)
  @ApiNoContentResponse({ description: 'Attempt recorded; no body' })
  async recordLoginAttempt(@Body() dto: LoginAttemptHookDto): Promise<void> {
    const ip = dto.ip_address ?? 'unknown';
    // Both calls swallow their own errors (SecurityService wraps them): a
    // logging or lockout hiccup must never turn into a failed auth-hook
    // response, which some providers treat as "deny the sign-in".
    await this.security.recordLoginAttempt(dto.user_id, ip, dto.success);
    if (!dto.success) {
      await this.security.checkAndLockAccount(dto.user_id, ip);
    }
  }
}
