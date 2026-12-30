import {
  Controller,
  Get,
  Post,
  Param,
  UseGuards,
  Header,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { Public } from '../auth/public.decorator';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { operationDisabled } from '../identity/identity-requirement-gate';

/**
 * Legacy plaintext-token invitation routes (user_invitations_v2).
 *
 * O-21-2 (DECIDED 2026-10-09) and DC-3: these routes are absent from the
 * release build and server-denied until the contract step removes them. Each
 * handler answers the one registered disabled-operation refusal (O-53-4 /
 * DC-5: 404 RELEASE.OPERATION.DISABLED) before any read, validation pipe or
 * write, so nothing reaches user_invitations_v2 through this controller.
 * Issue and acceptance live on /identity/invitations (feature 21, FR-019,
 * FR-020). Routes and role metadata are kept so the D5 inventory test
 * (identity-FR-005-O-21-2-legacy-inventory.spec.ts) can prove they refuse.
 *
 * No request body or path pipe is bound: a validation 400 would make the
 * refusal distinguishable from the byte-identical 404.
 */
@ApiTags('Onboarding')
@ApiNotFoundResponse({
  description: 'Disabled operation (O-21-2): RELEASE.OPERATION.DISABLED',
})
@Controller('onboarding')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
export class OnboardingInvitationsController {
  /** O-21-2 / DC-3: legacy plaintext-token issue is denied; use POST /identity/invitations. */
  @Post('invitations')
  @ApiBearerAuth('supabase-jwt')
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Forbidden' })
  @ApiOperation({ summary: 'Disabled: legacy invitation issue (O-21-2)' })
  @ApiResponse({
    status: 404,
    description: 'RELEASE.OPERATION.DISABLED: always refused; no success body',
  })
  @Roles(UserRole.OWNER, UserRole.PLATFORM_ADMIN)
  createInvitation(): never {
    throw operationDisabled();
  }

  /** O-21-2 / DC-3: plaintext-token lookup is denied; no token is read. */
  @Get('invitation/:token')
  @ApiOperation({
    summary: 'Disabled: legacy invitation lookup (O-21-2)',
    deprecated: true,
  })
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @ApiResponse({
    status: 404,
    description: 'RELEASE.OPERATION.DISABLED: always refused; no success body',
  })
  @Public()
  getInvitationByToken(@Param('token') _token: string): never {
    throw operationDisabled();
  }

  /** O-21-2 / DC-3: legacy acceptance is denied; use POST /identity/invitations/accept. */
  @Post('invitation/accept')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiBearerAuth('supabase-jwt')
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Forbidden' })
  @SkipRoles()
  @ApiOperation({ summary: 'Disabled: legacy invitation acceptance (O-21-2)' })
  @ApiResponse({
    status: 404,
    description: 'RELEASE.OPERATION.DISABLED: always refused; no success body',
  })
  acceptInvitation(): never {
    throw operationDisabled();
  }
}
