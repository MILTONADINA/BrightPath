import {
  Body,
  Controller,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestActorId } from '../common/request-identity';
import { ProviderDataExchangeDiagnosticsEnvironmentDto } from '../export/dto/provider-data-exchange.dto';
import { ProviderDataExchangeDiagnosticsService } from './provider-data-exchange-diagnostics.service';
import {
  DiagnosticsAdmissionView,
  DiagnosticsKillSwitchView,
} from './dto/provider-data-exchange-diagnostics-response.dto';

/** Platform-operator diagnostics controls (BP-CRASH-DIAGNOSTICS-001). No school-facing control. */
@ApiTags('Diagnostics')
@ApiBearerAuth('supabase-jwt')
@Throttle({ medium: { limit: 10, ttl: 60_000 } })
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'Not a platform operator, or missing capability',
})
@Controller('analytics/diagnostics')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
export class ProviderDataExchangeDiagnosticsController {
  constructor(
    private readonly diagnostics: ProviderDataExchangeDiagnosticsService,
  ) {}

  @Post('admission')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Evaluate the environment diagnostics profile against the admission checklist (read-only verdict)',
  })
  @ApiResponse({
    status: 200,
    type: DiagnosticsAdmissionView,
    description: 'Itemised admission result; never enables transmission',
  })
  @ApiNotFoundResponse({ description: 'DIAGNOSTICS_PROFILE_NOT_FOUND' })
  evaluateAdmission(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ProviderDataExchangeDiagnosticsEnvironmentDto,
  ) {
    return this.diagnostics.evaluateAdmission(
      requestActorId(req),
      req.authorizedRoles ?? req.userRoles ?? [],
      dto.environment,
    );
  }

  @Post('kill-switch')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Engage the diagnostics kill switch for an environment (no redeploy)',
  })
  @ApiResponse({
    status: 200,
    type: DiagnosticsKillSwitchView,
    description: 'Kill switch engaged',
  })
  @ApiNotFoundResponse({ description: 'DIAGNOSTICS_PROFILE_NOT_FOUND' })
  engageKillSwitch(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ProviderDataExchangeDiagnosticsEnvironmentDto,
  ) {
    return this.diagnostics.engageKillSwitch(
      requestActorId(req),
      dto.environment,
    );
  }
}
