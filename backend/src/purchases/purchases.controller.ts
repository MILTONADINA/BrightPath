import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiHeader,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  PurchaseBoardDto,
  PurchaseDecisionDto,
  PurchasePageQueryDto,
  PurchaseResultDto,
  PurchaseSubmitDto,
} from './purchases.dto';
import { PurchasesService } from './purchases.service';

function actor(req: SchoolCapabilityRequest) {
  const grants = req.schoolCapabilityGrants ?? [];
  const grant = grants[0];
  if (
    !grant ||
    grants.length !== 1 ||
    !['finance_preparer', 'finance_approver'].includes(grant.role)
  ) {
    throw new ForbiddenException('One school finance duty required');
  }
  return {
    scope: {
      tenant_id: requestTenantId(req),
      organization_id: grant.organizationId,
    },
    principal: requestGrantPrincipalId(req).toLowerCase(),
    preparer: grant.role === 'finance_preparer',
  };
}

function checkIntent(key: string, intent: string) {
  if (key !== intent)
    throw new BadRequestException('Matching Idempotency-Key required');
}

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'School grant required' })
@Controller('finance/purchases')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-FIN-VIEW-001')
export class PurchasesController {
  constructor(private readonly purchases: PurchasesService) {}

  @Get()
  @ApiOperation({
    summary: 'List school purchase requests and supplier choices',
  })
  @ProjectedResponse(PurchaseBoardDto)
  board(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: PurchasePageQueryDto,
  ) {
    return this.purchases.board(actor(req), query);
  }

  @Post()
  @ApiOperation({ summary: 'Submit an immutable purchase request' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(PurchaseResultDto, { created: true })
  submit(
    @Req() req: SchoolCapabilityRequest,
    @Body() dto: PurchaseSubmitDto,
    @Headers('idempotency-key') key: string,
  ) {
    checkIntent(key, dto.intent_id);
    return this.purchases.submit(actor(req), dto);
  }

  @Post('decisions')
  @ApiOperation({
    summary: 'Approve a purchase request or acknowledge full delivery',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(PurchaseResultDto, { created: true })
  decide(
    @Req() req: SchoolCapabilityRequest,
    @Body() dto: PurchaseDecisionDto,
    @Headers('idempotency-key') key: string,
  ) {
    checkIntent(key, dto.intent_id);
    return this.purchases.decide(actor(req), dto);
  }
}
