import {
  Controller,
  Get,
  Param,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { Request } from 'express';
import { FinanceStudentsService } from './finance-students.service';
import { InvoicesService } from './invoices.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  FinancePaginationQueryDto,
  FinanceStudentPaginationQueryDto,
} from './dto/finance-student-pagination-query.dto';

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

/**
 * Finance student lookups, per-student statement, invoice metadata and the
 * by-term report. Paths are distinct-segment-length from the invoices/:id and
 * students/:id routes in the sibling controllers, so route ordering is moot.
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceStudentsController {
  constructor(
    private readonly students: FinanceStudentsService,
    private readonly invoices: InvoicesService,
  ) {}

  private sub(req: Request): string {
    return req.user?.sub ?? '';
  }

  @Get('students/list-basic')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Basic student list for invoice dropdowns' })
  listBasic(@Req() req: Request) {
    return this.students.listBasic(this.sub(req));
  }

  @Get('students/list-for-statements')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Students with contact details for statements' })
  listForStatements(
    @Req() req: Request,
    @Query() query: FinanceStudentPaginationQueryDto,
  ) {
    return this.students.listForStatements(
      this.sub(req),
      query.page ?? 1,
      query.limit ?? 100,
    );
  }

  @Get('students/search')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Search students for fee lookup' })
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'limit', required: false })
  search(
    @Req() req: Request,
    @Query('q') q?: string,
    @Query('limit') limit?: string,
  ) {
    const n = limit ? parseInt(limit, 10) : 10;
    return this.students.search(
      this.sub(req),
      q ?? '',
      Number.isNaN(n) ? 10 : n,
    );
  }

  @Get('students/:studentId/statement')
  @Roles(...FIN_ROLES)
  @ApiOperation({
    summary: 'Per-student statement (invoices + payments + summary)',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  statement(
    @Req() req: Request,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: FinancePaginationQueryDto,
  ) {
    return this.students.getStatement(
      this.sub(req),
      studentId,
      query.page ?? 1,
      query.limit ?? 100,
    );
  }

  @Get('invoices/:id/tenant')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'The tenant that owns an invoice' })
  @ApiParam({ name: 'id', format: 'uuid' })
  invoiceTenant(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    return this.students.getInvoiceTenant(this.sub(req), id);
  }

  @Get('invoices/:id/student-profile')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Invoice with student + profile' })
  @ApiParam({ name: 'id', format: 'uuid' })
  invoiceStudentProfile(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.students.getInvoiceStudentProfile(this.sub(req), id);
  }

  @Get('reports/by-term')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @ApiOperation({ summary: 'Financial report for a term' })
  @ApiQuery({ name: 'termId', required: true })
  reportByTerm(
    @Req() req: Request,
    // Validate as a UUID so a missing/empty/malformed termId 400s at the pipe
    // instead of reaching the uuid column and 500ing in Prisma.
    @Query('termId', ParseUUIDPipe) termId: string,
  ) {
    return this.invoices.getReportByTerm(this.sub(req), termId);
  }
}
