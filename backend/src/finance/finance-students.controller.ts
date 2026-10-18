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
  ApiOkResponse,
  ApiParam,
  ApiQuery,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { FinanceStudentsService } from './finance-students.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  FinancePaginationQueryDto,
  FinanceStudentPaginationQueryDto,
} from './dto/finance-student-pagination-query.dto';
import { StudentStatementResponseDto } from './dto/student-statement-response.dto';
import { requireActorId } from '../common/require-actor-id';

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceStudentsController {
  constructor(private readonly students: FinanceStudentsService) {}

  private sub(req: RoleScopedRequest): string {
    return requireActorId(req.user?.sub);
  }

  @Get('students/list-basic')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Basic student list for invoice dropdowns' })
  listBasic(
    @Req() req: RoleScopedRequest,
    @Query() query: FinancePaginationQueryDto,
  ) {
    return this.students.listBasic(this.sub(req), req.organizationScope, {
      limit: query.limit ?? 100,
      after: query.after,
    });
  }

  @Get('students/list-for-statements')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Students with contact details for statements' })
  listForStatements(
    @Req() req: RoleScopedRequest,
    @Query() query: FinanceStudentPaginationQueryDto,
  ) {
    return this.students.listForStatements(
      this.sub(req),
      query.limit ?? 100,
      query.after,
      query.school_id,
    );
  }

  @Get('students/search')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Search students for fee lookup' })
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'limit', required: false })
  search(
    @Req() req: RoleScopedRequest,
    @Query('q') q?: string,
    @Query('limit') limit?: string,
  ) {
    const n = limit ? parseInt(limit, 10) : 10;
    return this.students.search(
      this.sub(req),
      q ?? '',
      Number.isNaN(n) ? 10 : n,
      req.organizationScope,
    );
  }

  @Get('students/:studentId/statement')
  @Roles(...FIN_ROLES)
  @ApiOperation({
    summary: 'Per-student statement (invoices + payments + summary)',
  })
  @ApiOkResponse({ type: StudentStatementResponseDto })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  statement(
    @Req() req: RoleScopedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.students.getStatement(
      this.sub(req),
      studentId,
      req.organizationScope,
    );
  }

  @Get('invoices/:id/tenant')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'The tenant that owns an invoice' })
  @ApiParam({ name: 'id', format: 'uuid' })
  invoiceTenant(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.students.getInvoiceTenant(
      this.sub(req),
      id,
      req.organizationScope,
    );
  }

  @Get('invoices/:id/student-profile')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Invoice with student + profile' })
  @ApiParam({ name: 'id', format: 'uuid' })
  invoiceStudentProfile(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.students.getInvoiceStudentProfile(
      this.sub(req),
      id,
      req.organizationScope,
    );
  }
}
