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
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ClinicalEncounterCorrectionService } from './clinical-encounter-correction.service';
import { CorrectClinicalEncounterDto } from './dto/correct-clinical-encounter.dto';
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
import { ClinicalEncounterCorrectionView } from './dto/clinical-encounters-response.dto';

type EncounterRequest = Request & RoleScopedRequest;

@ApiTags('Clinical Encounters')
@ApiBearerAuth('supabase-jwt')
@Controller('clinical/encounters')
// US-07.2 / FR-009: no clinical operation is admitted by the release profile.
@ReleaseOperationDisabled('clinical-encounter-correction')
@UseGuards(SupabaseGuard, RolesGuard)
export class ClinicalEncountersController {
  constructor(
    private readonly corrections: ClinicalEncounterCorrectionService,
  ) {}

  @Post(':id/corrections')
  // Role rank grants nothing: the clinical capability is checked in the service.
  @Roles(UserRole.ADMIN, UserRole.NURSE)
  @ClinicalEffectCardinality(ZERO_OR_ONE)
  @ApiOperation({ summary: 'Correct a clinical encounter as a new version' })
  @ApiParam({ name: 'id', description: 'Encounter UUID' })
  @ApiResponse({
    status: 404,
    description: 'Not found (identical body for all scope misses)',
  })
  @ApiResponse({ status: 409, description: 'Stale base version' })
  @ApiResponse({ status: 422, description: 'Learner assent not recorded' })
  @ApiResponse({
    status: 201,
    type: ClinicalEncounterCorrectionView,
    description: 'Created',
  })
  correct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CorrectClinicalEncounterDto,
    @Req() req: EncounterRequest,
  ) {
    return this.corrections.correct(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      req.organizationScope ?? { tenantWide: false, organizationIds: [] },
      id,
      dto,
    );
  }
}
