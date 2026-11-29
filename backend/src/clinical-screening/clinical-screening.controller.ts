import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ClinicalScreeningService } from './clinical-screening.service';
import {
  CorrectScreeningObservationDto,
  RecordScreeningObservationDto,
} from './dto/screening-observation.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { ReleaseOperationDisabled } from '../common/decorators/release-operation-disabled.decorator';
import {
  ClinicalEffectCardinality,
  ZERO_OR_ONE,
} from '../clinical-effects/clinical-effect.contract';
import { ClinicalScreeningObservationView } from './dto/clinical-screening-response.dto';

type ScreeningRequest = Request & RoleScopedRequest;

@ApiTags('Clinical Screening')
@ApiBearerAuth('supabase-jwt')
@Controller('clinical/screening-observations')
// US-07.6 / FR-009: no clinical operation is admitted by the release profile.
@ReleaseOperationDisabled('clinical-screening-observation')
@UseGuards(SupabaseGuard, RolesGuard)
export class ClinicalScreeningController {
  constructor(private readonly screening: ClinicalScreeningService) {}

  @Post()
  // Role rank grants nothing: consent and protocol approval are checked in the service.
  @Roles(UserRole.ADMIN, UserRole.NURSE)
  @ClinicalEffectCardinality(ZERO_OR_ONE)
  @ApiOperation({ summary: 'Record a consented screening observation' })
  @ApiResponse({ status: 404, description: 'Learner not found' })
  @ApiResponse({
    status: 409,
    description: 'Intent used for another observation',
  })
  @ApiResponse({
    status: 201,
    type: ClinicalScreeningObservationView,
    description: 'Created',
  })
  record(
    @Body() dto: RecordScreeningObservationDto,
    @Req() req: ScreeningRequest,
  ) {
    return this.screening.record(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      req.organizationScope ?? { tenantWide: false, organizationIds: [] },
      dto,
    );
  }

  @Post(':observation_group_id/corrections')
  @Roles(UserRole.ADMIN, UserRole.NURSE)
  @ClinicalEffectCardinality(ZERO_OR_ONE)
  @ApiOperation({
    summary: 'Append a corrected version of a screening observation',
  })
  @ApiResponse({ status: 404, description: 'Observation not found' })
  @ApiResponse({
    status: 409,
    description: 'Stale base version or intent conflict',
  })
  @ApiResponse({
    status: 201,
    type: ClinicalScreeningObservationView,
    description: 'Created',
  })
  correct(
    @Param('observation_group_id', ParseUUIDPipe) groupId: string,
    @Body() dto: CorrectScreeningObservationDto,
    @Req() req: ScreeningRequest,
  ) {
    return this.screening.correct(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      req.organizationScope ?? { tenantWide: false, organizationIds: [] },
      groupId,
      dto,
    );
  }
}
