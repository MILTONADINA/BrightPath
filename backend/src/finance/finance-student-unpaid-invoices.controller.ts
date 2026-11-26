import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import {
  requestGrantPrincipalId,
  requestRoleScope,
} from '../common/request-identity';
import { InvoicesService } from './invoices.service';
import { StudentOutstandingInvoiceResponseDto } from './dto/student-outstanding-invoice-response.dto';

/**
 * FR-022 allocation picker (BP-PAYMENT-ALLOCATE-001): a learner's outstanding
 * invoices, the eligible obligations of one settlement allocation. Admitted
 * only by a CURRENT role grant holding BP-PAYMENT-ALLOCATE-001
 * (OWNER-GRANT-001; finance preparer); a user_roles label grants nothing. The
 * read is predicated on the session tenant AND the granted leaf schools only
 * (guard-attached scope; Prisma bypasses RLS).
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-PAYMENT-ALLOCATE-001')
export class FinanceStudentUnpaidInvoicesController {
  constructor(private readonly invoiceService: InvoicesService) {}

  @Get('students/:studentId/invoices/unpaid')
  @ApiOperation({
    summary: 'Outstanding invoices for a student',
    // INV-CONTRACT-032: keep the released operationId (generated clients name methods from it)
    operationId: 'FinanceStudentFinanceController_getStudentUnpaidInvoices',
  })
  @ApiOkResponse({ type: StudentOutstandingInvoiceResponseDto, isArray: true })
  getStudentUnpaidInvoices(
    @Req() req: SchoolCapabilityRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.invoiceService.findUnpaidByStudent(
      requestGrantPrincipalId(req),
      studentId,
      requestRoleScope(req),
    );
  }
}
