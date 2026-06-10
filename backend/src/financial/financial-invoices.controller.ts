import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  UseGuards,
  Request,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { FinancialService } from './financial.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  Max,
} from 'class-validator';

class CreateInvoiceDto {
  @IsNotEmpty() @IsUUID() student_id!: string;
  @IsNotEmpty() @IsNumber() @Min(0.01) @Max(10_000_000) amount!: number;
  @IsOptional() @IsString() due_date?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsUUID() fee_structure_id?: string;
}

class UpdateInvoiceDto {
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsNumber() @Min(0) @Max(10_000_000) paid_amount?: number;
  @IsOptional() @IsString() notes?: string;
}

/**
 * Financial Invoices Controller
 * Handles invoice CRUD operations.
 */
@ApiTags('Financial')
@ApiBearerAuth('supabase-jwt')
@Controller('financial')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancialInvoicesController {
  constructor(private readonly financialService: FinancialService) {}

  @Post('invoices')
  @ApiOperation({ summary: 'Create an invoice' })
  @Roles('admin', 'bursar')
  createInvoice(
    @Request() req: AuthenticatedRequest,
    @Body() body: CreateInvoiceDto,
  ) {
    return this.financialService.createInvoice(
      req.user.tenant_id ?? '',
      req.user.sub,
      body as unknown as Record<string, unknown>,
    );
  }

  @Get('invoices')
  @ApiOperation({ summary: 'List all invoices' })
  @Roles('admin', 'bursar', 'principal', 'parent')
  @UseGuards(ParentChildGuard)
  findAllInvoices(
    @Request() req: AuthenticatedRequest,
    @Query('studentId') studentId?: string,
    @Query('status') status?: string,
  ) {
    // A parent/student (no staff role) must only see their own children's
    // invoices — otherwise omitting studentId would leak every student's.
    const roles = req.userRoles ?? [];
    const isStaff = roles.some((r) =>
      [
        'admin',
        'bursar',
        'finance',
        'principal',
        'school_admin',
        'owner',
        'teacher',
        'hod',
      ].includes(r),
    );
    const parentScopeUserId = !isStaff ? req.user.sub : undefined;
    return this.financialService.findAllInvoices(
      req.user.tenant_id ?? '',
      { studentId, status },
      parentScopeUserId,
    );
  }

  @Get('invoices/:id')
  @ApiOperation({ summary: 'Get invoice by ID' })
  @Roles('admin', 'bursar', 'principal', 'parent')
  findOneInvoice(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.financialService.findOneInvoice(req.user.tenant_id ?? '', id);
  }

  @Patch('invoices/:id')
  @ApiOperation({ summary: 'Update an invoice' })
  @Roles('admin', 'bursar')
  updateInvoice(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: UpdateInvoiceDto,
  ) {
    return this.financialService.updateInvoice(
      req.user.tenant_id ?? '',
      id,
      body as unknown as Record<string, unknown>,
    );
  }
}
