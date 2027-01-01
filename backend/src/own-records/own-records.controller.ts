import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  OwnRecordChildPageDto,
  OwnRecordInvoicePageDto,
  OwnRecordPageQueryDto,
  OwnRecordPaymentPageDto,
} from './dto/own-records.dto';
import {
  OwnRecord,
  OwnRecordGuard,
  type OwnRecordRequest,
} from './own-record.guard';
import { OwnRecordsService } from './own-records.service';

/**
 * Feature 30 FR-100 to FR-101 (PROVISIONAL): a learner's own fees and the
 * guardian's view of them. Read only; the relationship alone admits.
 */
@ApiTags('Own records')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('own-records')
@UseGuards(SupabaseGuard, OwnRecordGuard)
export class OwnRecordsController {
  constructor(private readonly records: OwnRecordsService) {}

  @Get('fees/invoices')
  @OwnRecord('self')
  @ApiOperation({ summary: "The learner's own invoices" })
  @ProjectedResponse(OwnRecordInvoicePageDto)
  ownInvoices(
    @Req() req: OwnRecordRequest,
    @Query() query: OwnRecordPageQueryDto,
  ) {
    return this.records.invoices(req.heldLearners!, query);
  }

  @Get('fees/payments')
  @OwnRecord('self')
  @ApiOperation({ summary: "The learner's own payments" })
  @ProjectedResponse(OwnRecordPaymentPageDto)
  ownPayments(
    @Req() req: OwnRecordRequest,
    @Query() query: OwnRecordPageQueryDto,
  ) {
    return this.records.payments(req.heldLearners!, query);
  }

  @Get('children')
  @OwnRecord('child')
  @ApiOperation({ summary: 'The learners the caller is a live guardian of' })
  @ProjectedResponse(OwnRecordChildPageDto)
  children(
    @Req() req: OwnRecordRequest,
    @Query() query: OwnRecordPageQueryDto,
  ) {
    return this.records.children(req.heldLearners!, query);
  }

  @Get('children/:studentId/invoices')
  @OwnRecord('child')
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiOperation({ summary: "A guarded learner's invoices" })
  @ProjectedResponse(OwnRecordInvoicePageDto)
  childInvoices(
    @Req() req: OwnRecordRequest,
    @Param('studentId', ParseUUIDPipe) _studentId: string,
    @Query() query: OwnRecordPageQueryDto,
  ) {
    return this.records.invoices(req.heldLearners!, query);
  }

  @Get('children/:studentId/payments')
  @OwnRecord('child')
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiOperation({ summary: "A guarded learner's payments" })
  @ProjectedResponse(OwnRecordPaymentPageDto)
  childPayments(
    @Req() req: OwnRecordRequest,
    @Param('studentId', ParseUUIDPipe) _studentId: string,
    @Query() query: OwnRecordPageQueryDto,
  ) {
    return this.records.payments(req.heldLearners!, query);
  }
}
