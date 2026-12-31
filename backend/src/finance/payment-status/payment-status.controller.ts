import { Controller, Get, Param, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../../auth/role-grants/school-grant-door.helper';
import { type RoleScopedRequest, RolesGuard } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { requireTenantId } from '../../common/require-tenant-id';
import {
  PaymentInitiationPageDto,
  PaymentInitiationQueryDto,
  PaymentStatusParamDto,
  PaymentStatusView,
} from './payment-status.dto';
import { PaymentStatusService } from './payment-status.service';

/**
 * J076: payment status by initiation identity. No `@Roles()` on purpose: only
 * the stored school grant admits (feature 30 FR-072c).
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@Controller('payments')
@UseGuards(SupabaseGuard, RolesGuard)
export class PaymentStatusController {
  constructor(private readonly reads: PaymentStatusService) {}

  @Get('initiations')
  @AdmitsSchoolGrant('finance.payment_status.read')
  @ApiOperation({ summary: 'List mobile-money payment initiations' })
  @ApiOkResponse({ type: PaymentInitiationPageDto })
  initiations(
    @Query() query: PaymentInitiationQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reads.initiations(
      requireTenantId(req.tenantId),
      req.organizationScope?.organizationIds ?? [],
      query,
    );
  }

  @Get('status/:reference')
  @AdmitsSchoolGrant('finance.payment_status.read')
  @ApiOperation({
    summary: 'Read the stored status of one initiated payment; settles nothing',
  })
  @ApiOkResponse({ type: PaymentStatusView })
  @ApiNotFoundResponse({ description: 'Payment not found' })
  status(
    @Param() params: PaymentStatusParamDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reads.byReference(
      requireTenantId(req.tenantId),
      req.organizationScope?.organizationIds ?? [],
      params.reference,
    );
  }
}
