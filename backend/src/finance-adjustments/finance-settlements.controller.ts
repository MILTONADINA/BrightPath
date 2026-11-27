import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  FinanceAdjustmentsOperation,
  type FinanceAdjustmentsPrincipal,
} from './finance-adjustments-admission.guard';
import { FinanceAdjustmentsActor } from './finance-adjustments-principal.decorator';
import {
  FinanceAdjustmentsControllerDocs,
  FinanceAdjustmentsMutationDocs,
} from './finance-adjustments-swagger.helper';
import { FinanceSettlementsService } from './finance-settlements.service';
import { FinanceCorrectionsService } from './finance-corrections.service';
import {
  FinanceAdjustmentsRecordSettlementDto,
  FinanceAdjustmentsSettlementResponseDto,
} from './dto/finance-adjustments-settlement.dto';
import {
  FinanceAdjustmentsCorrectionResponseDto,
  FinanceAdjustmentsDecideCorrectionDto,
  FinanceAdjustmentsPrepareCorrectionDto,
} from './dto/finance-adjustments-correction.dto';

/** Feature 18 ledger writes: manual settlement and corrections (dark). */
@ApiTags('Finance Adjustments')
@FinanceAdjustmentsControllerDocs()
@Controller('finance')
export class FinanceSettlementsController {
  constructor(
    private readonly settlements: FinanceSettlementsService,
    private readonly corrections: FinanceCorrectionsService,
  ) {}

  @Post('settlements/manual')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @FinanceAdjustmentsOperation('finance.settlement.record_manual')
  @FinanceAdjustmentsMutationDocs()
  @ApiOperation({
    summary: 'Record one approved cash or bank settlement (no provider state)',
  })
  @ApiCreatedResponse({ type: FinanceAdjustmentsSettlementResponseDto })
  record(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Body() dto: FinanceAdjustmentsRecordSettlementDto,
  ): Promise<FinanceAdjustmentsSettlementResponseDto> {
    return this.settlements.record(p, dto);
  }

  @Get('settlements/:id')
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @FinanceAdjustmentsOperation('finance.settlement.get')
  @ApiOperation({ summary: 'Read one settlement fact in the caller school' })
  @ApiOkResponse({ type: FinanceAdjustmentsSettlementResponseDto })
  get(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<FinanceAdjustmentsSettlementResponseDto> {
    return this.settlements.get(p, id);
  }

  @Post('corrections')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @FinanceAdjustmentsOperation('finance.correction.prepare')
  @FinanceAdjustmentsMutationDocs()
  @ApiOperation({
    summary: 'Prepare one linked correction against a settlement',
  })
  @ApiCreatedResponse({ type: FinanceAdjustmentsCorrectionResponseDto })
  prepare(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Body() dto: FinanceAdjustmentsPrepareCorrectionDto,
  ): Promise<FinanceAdjustmentsCorrectionResponseDto> {
    return this.corrections.prepare(p, dto);
  }

  @Post('corrections/:id/approve')
  @HttpCode(200)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @FinanceAdjustmentsOperation('finance.correction.approve')
  @FinanceAdjustmentsMutationDocs()
  @ApiOperation({
    summary: 'Approve or refuse a correction (approver differs from preparer)',
  })
  @ApiOkResponse({ type: FinanceAdjustmentsCorrectionResponseDto })
  decide(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: FinanceAdjustmentsDecideCorrectionDto,
  ): Promise<FinanceAdjustmentsCorrectionResponseDto> {
    return this.corrections.decide(p, id, dto);
  }
}
