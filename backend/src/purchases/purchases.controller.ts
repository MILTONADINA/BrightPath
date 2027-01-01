import {
  Body,
  Controller,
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
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { actor, checkIntent } from './purchase-access.helper';
import {
  currencyReplay,
  decisionReplay,
  submitReplay,
  supplierReplay,
} from './purchase-replay.helper';
import {
  CurrencyChangeDto,
  CurrencyResultDto,
  SupplierChangeDto,
  SupplierPageDto,
  SupplierResultDto,
} from './purchasing-setup.dto';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  KeysetDto,
  PurchaseBoardDto,
  PurchaseDecisionDto,
  PurchaseDecisionResultDto,
  PurchasePageQueryDto,
  PurchaseResultDto,
  PurchaseSubmitDto,
} from './purchases.dto';
import { PurchasesService } from './purchases.service';

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'School grant required' })
@Controller('finance')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
export class PurchasesController {
  constructor(private readonly purchases: PurchasesService) {}

  @Get('purchases')
  @SchoolCapability('BP-FIN-VIEW-001')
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

  @Post('purchases')
  @ReplayedThrough(submitReplay)
  @SchoolCapability('finance.purchase.prepare')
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

  @Post('purchases/decisions')
  @ReplayedThrough(decisionReplay)
  @SchoolCapability('finance.purchase.prepare', 'finance.purchase.approve')
  @ApiOperation({
    summary: 'Decide, withdraw, issue, receive or cancel a purchase',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(PurchaseDecisionResultDto, { created: true })
  decide(
    @Req() req: SchoolCapabilityRequest,
    @Body() dto: PurchaseDecisionDto,
    @Headers('idempotency-key') key: string,
  ) {
    checkIntent(key, dto.intent_id);
    return this.purchases.decide(actor(req), dto);
  }

  @Get('suppliers')
  @SchoolCapability('BP-FIN-VIEW-001')
  @ApiOperation({ summary: 'List school suppliers and pending revisions' })
  @ProjectedResponse(SupplierPageDto)
  suppliers(@Req() req: SchoolCapabilityRequest, @Query() query: KeysetDto) {
    return this.purchases.suppliers(actor(req), query);
  }

  @Post('suppliers')
  @ReplayedThrough(supplierReplay)
  @SchoolCapability('finance.supplier.prepare', 'finance.supplier.approve')
  @ApiOperation({
    summary: 'Propose, approve, correct or end a school supplier',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(SupplierResultDto, { created: true })
  supplier(
    @Req() req: SchoolCapabilityRequest,
    @Body() dto: SupplierChangeDto,
    @Headers('idempotency-key') key: string,
  ) {
    checkIntent(key, dto.intent_id);
    return this.purchases.supplier(actor(req), dto);
  }

  @Post('purchases/currencies')
  @ReplayedThrough(currencyReplay)
  @SchoolCapability(
    'finance.purchase_currency.prepare',
    'finance.purchase_currency.approve',
  )
  @ApiOperation({
    summary: 'Propose or independently publish a purchasing currency',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(CurrencyResultDto, { created: true })
  currency(
    @Req() req: SchoolCapabilityRequest,
    @Body() dto: CurrencyChangeDto,
    @Headers('idempotency-key') key: string,
  ) {
    checkIntent(key, dto.intent_id);
    return this.purchases.currency(actor(req), dto);
  }
}
