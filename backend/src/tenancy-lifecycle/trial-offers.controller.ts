import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { ActivationOffersService } from './activation-offers.service';
import {
  TenancyLifecycleActivationOffersQueryDto,
  TenancyLifecycleTrialOffersDto,
} from './dto/activation-offers.dto';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';

/** FR-008b AC3: the choices of the trial control, for whoever may start one. */
@ApiTags('Tenancy Lifecycle')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'LIFECYCLE.OPERATION.NOT_GRANTED' })
@ApiNotFoundResponse({ description: 'Tenant not found' })
@Controller('platform/tenants/:tenantId/trial-offers')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
export class TrialOffersController {
  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    private readonly offers: ActivationOffersService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Approved offers this tenant may start a trial on' })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ProjectedResponse(TenancyLifecycleTrialOffersDto)
  async list(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() query: TenancyLifecycleActivationOffersQueryDto,
    @Req() req: Request,
  ) {
    await this.authority.assertGranted(
      requestGrantPrincipalId(req),
      'saas.trial.start',
    );
    return this.offers.listForTrial(tenantId, query.limit);
  }
}
