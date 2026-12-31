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
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  FinancePaginationQueryDto,
  FinanceStudentPaginationQueryDto,
} from './dto/finance-student-pagination-query.dto';
import { ApiPaginatedStatementStudentList } from './finance-list-docs.decorator';
import { StudentStatementResponseDto } from './dto/student-statement-response.dto';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import {
  SchoolCapability,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { FinanceStudentStatementGuard } from './finance-student-statement.guard';

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard)
export class FinanceStudentsController {
  constructor(private readonly students: FinanceStudentsService) {}

  @Get('students/list-basic')
  @UseGuards(RolesGuard)
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Basic student list for invoice dropdowns' })
  listBasic(
    @Req() req: RoleScopedRequest,
    @Query() query: FinancePaginationQueryDto,
  ) {
    return this.students.listBasic(requestActorId(req), req.organizationScope, {
      limit: query.limit ?? 100,
      after: query.after,
    });
  }

  @Get('students/list-for-statements')
  @UseGuards(FinanceStudentStatementGuard)
  @SchoolCapability('BP-STATEMENT-VIEW-001')
  @ApiPaginatedStatementStudentList()
  listForStatements(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: FinanceStudentPaginationQueryDto,
  ) {
    return this.students.listForStatements(
      requestTenantId(req),
      requestRoleScope(req),
      query,
    );
  }

  @Get('students/search')
  @UseGuards(RolesGuard)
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
      requestActorId(req),
      q ?? '',
      Number.isNaN(n) ? 10 : n,
      req.organizationScope,
    );
  }

  @Get('students/:studentId/statement')
  @UseGuards(FinanceStudentStatementGuard)
  @SchoolCapability('BP-STATEMENT-VIEW-001')
  @ApiOperation({
    summary: 'Per-student statement (invoices + payments + summary)',
  })
  @ApiOkResponse({ type: StudentStatementResponseDto })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  statement(
    @Req() req: SchoolCapabilityRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.students.getGrantedStatement(
      requestTenantId(req),
      studentId,
      requestRoleScope(req),
    );
  }

  @Get('invoices/:id/tenant')
  @UseGuards(RolesGuard)
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'The tenant that owns an invoice' })
  @ApiParam({ name: 'id', format: 'uuid' })
  invoiceTenant(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.students.getInvoiceTenant(
      requestActorId(req),
      id,
      req.organizationScope,
    );
  }

  @Get('invoices/:id/student-profile')
  @UseGuards(RolesGuard)
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Invoice with student + profile' })
  @ApiParam({ name: 'id', format: 'uuid' })
  invoiceStudentProfile(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.students.getInvoiceStudentProfile(
      requestActorId(req),
      id,
      req.organizationScope,
    );
  }
}
