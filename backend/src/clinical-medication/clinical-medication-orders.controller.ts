import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ClinicalMedicationOrderService } from './medication-order.service';
import { RecordMedicationOrderDto } from './dto/record-medication-order.dto';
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
import { ClinicalMedicationOrderView } from './dto/clinical-medication-response.dto';

type MedicationOrderRequest = Request & RoleScopedRequest;

@ApiTags('Clinical Medication')
@ApiBearerAuth('supabase-jwt')
@Controller('clinical/medication-orders')
// US-07.3 / FR-009: no clinical operation is admitted by the release profile.
@ReleaseOperationDisabled('clinical-medication-order')
@UseGuards(SupabaseGuard, RolesGuard)
export class ClinicalMedicationOrderController {
  constructor(private readonly orders: ClinicalMedicationOrderService) {}

  @Post()
  // FR-011: at most one order version per intent.
  @ClinicalEffectCardinality(ZERO_OR_ONE)
  // Role rank grants nothing: prescriber authority is checked in the service.
  @Roles(UserRole.ADMIN, UserRole.NURSE)
  @ApiOperation({ summary: 'Record a medication order version' })
  @ApiResponse({ status: 403, description: 'No prescriber authority' })
  @ApiResponse({ status: 404, description: 'Learner not found' })
  @ApiResponse({ status: 409, description: 'Intent used for another order' })
  @ApiResponse({
    status: 201,
    type: ClinicalMedicationOrderView,
    description: 'Created',
  })
  record(
    @Body() dto: RecordMedicationOrderDto,
    @Req() req: MedicationOrderRequest,
  ) {
    return this.orders.record(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      req.organizationScope ?? { tenantWide: false, organizationIds: [] },
      dto,
    );
  }
}
