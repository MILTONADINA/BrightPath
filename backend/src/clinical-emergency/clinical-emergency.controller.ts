import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ClinicalEmergencyActionService } from './clinical-emergency-action.service';
import { RecordEmergencyActionDto } from './dto/record-emergency-action.dto';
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
import { ClinicalEmergencyActionView } from './dto/clinical-emergency-response.dto';

type EmergencyRequest = Request & RoleScopedRequest;

@ApiTags('Clinical Emergency')
@ApiBearerAuth('supabase-jwt')
@Controller('clinical/emergency-actions')
// US-07.5 / FR-009: no clinical operation is admitted by the release profile.
@ReleaseOperationDisabled('clinical-emergency-action')
@UseGuards(SupabaseGuard, RolesGuard)
export class ClinicalEmergencyController {
  constructor(private readonly actions: ClinicalEmergencyActionService) {}

  @Post()
  // Role rank grants nothing: the emergency window is checked in the service.
  @Roles(UserRole.ADMIN, UserRole.NURSE)
  @ClinicalEffectCardinality(ZERO_OR_ONE)
  @ApiOperation({ summary: 'Record an emergency or break-glass care action' })
  @ApiResponse({ status: 403, description: 'No current emergency window' })
  @ApiResponse({ status: 404, description: 'Learner not found' })
  @ApiResponse({ status: 409, description: 'Intent used for another action' })
  @ApiResponse({
    status: 201,
    type: ClinicalEmergencyActionView,
    description: 'Created',
  })
  record(@Body() dto: RecordEmergencyActionDto, @Req() req: EmergencyRequest) {
    return this.actions.record(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      req.organizationScope ?? { tenantWide: false, organizationIds: [] },
      dto,
    );
  }
}
