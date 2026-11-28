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
import { ClinicalMedicationAdministrationService } from './medication-administration.service';
import { RecordMedicationAdministrationDto } from './dto/record-medication-administration.dto';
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
import { ClinicalMedicationAdministrationView } from './dto/clinical-medication-response.dto';

type MedicationAdministrationRequest = Request & RoleScopedRequest;

@ApiTags('Clinical Medication')
@ApiBearerAuth('supabase-jwt')
@Controller('clinical/medication-orders')
// US-07.4 / FR-009: no clinical operation is admitted by the release profile.
@ReleaseOperationDisabled('clinical-medication-administration')
@UseGuards(SupabaseGuard, RolesGuard)
export class ClinicalMedicationAdministrationController {
  constructor(
    private readonly administrations: ClinicalMedicationAdministrationService,
  ) {}

  @Post(':orderId/administrations')
  // FR-011: at most one administration per intent.
  @ClinicalEffectCardinality(ZERO_OR_ONE)
  // Role rank grants nothing: administering authority is checked in the service.
  @Roles(UserRole.ADMIN, UserRole.NURSE)
  @ApiOperation({
    summary: 'Record one medication administration against an order version',
  })
  @ApiResponse({ status: 403, description: 'No administering authority' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  @ApiResponse({
    status: 409,
    description: 'Duplicate dose, or intent used for another administration',
  })
  @ApiResponse({
    status: 422,
    description:
      'WRONG_LEARNER, ORDER_VERSION_STALE, CHECK_MISSING or ADMINISTRATION_POLICY_MISSING',
  })
  @ApiResponse({
    status: 201,
    type: ClinicalMedicationAdministrationView,
    description: 'Created',
  })
  record(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() dto: RecordMedicationAdministrationDto,
    @Req() req: MedicationAdministrationRequest,
  ) {
    return this.administrations.record(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      req.organizationScope ?? { tenantWide: false, organizationIds: [] },
      orderId,
      dto,
    );
  }
}
