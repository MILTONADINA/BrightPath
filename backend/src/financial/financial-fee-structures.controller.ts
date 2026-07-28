import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  ParseUUIDPipe,
  Delete,
  UseGuards,
  Request,
  NotFoundException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { FinancialService } from './financial.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsBoolean,
  IsUUID,
  MaxLength,
} from 'class-validator';
import {
  IsNonNegativeMoney,
  IsPositiveMoney,
} from './financial-money.decorator';

// ============================================================================
// DTOs
// ============================================================================

// R55-sib: `description` is NOT a fee_structures column — it was spread into
// prisma via the service's raw `{...data}` update and would 500. Dropped so
// these DTOs match the real columns. `category`/`billing_frequency`/`is_mandatory`
// are read by the service's explicit allowlist, so they are declared here too.
export class CreateFeeStructureDto {
  // name/academic_year_id/category/billing_frequency are NOT-NULL columns with
  // no default; @IsOptional here made an omitted value a Prisma 500 instead of a
  // clean 400. category is part of the fee natural-key so must not silently default.
  @IsNotEmpty() @IsString() @MaxLength(255) name!: string;
  @IsUUID() academic_year_id!: string;
  @IsOptional() @IsUUID() grade_level_id?: string;
  @IsNotEmpty() @IsPositiveMoney() amount!: number;
  @IsOptional() @IsString() @MaxLength(50) fee_type?: string;
  @IsNotEmpty() @IsString() @MaxLength(50) category!: string;
  @IsOptional() @IsString() @MaxLength(50) billing_frequency?: string;
  @IsOptional() @IsBoolean() is_mandatory?: boolean;
}

export class UpdateFeeStructureDto {
  // @MaxLength mirrors the Create DTO / the VarChar column widths so an
  // over-long PATCH value 400s at the pipe instead of 500ing in Postgres (22001).
  @IsOptional() @IsString() @MaxLength(255) name?: string;
  @IsOptional() @IsUUID() academic_year_id?: string;
  @IsOptional() @IsUUID() grade_level_id?: string;
  @IsOptional() @IsNonNegativeMoney() amount?: number;
  @IsOptional() @IsString() @MaxLength(50) fee_type?: string;
  @IsOptional() @IsString() @MaxLength(50) category?: string;
  @IsOptional() @IsString() @MaxLength(50) billing_frequency?: string;
  @IsOptional() @IsBoolean() is_mandatory?: boolean;
  @IsOptional() @IsBoolean() is_active?: boolean;
}

@ApiTags('Financial')
@ApiBearerAuth('supabase-jwt')
@Controller('financial')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancialFeeStructuresController {
  constructor(private readonly financialService: FinancialService) {}

  // ============================================================================
  // FEE STRUCTURES
  // ============================================================================

  @Post('fee-structures')
  @ApiOperation({ summary: 'Create a fee structure' })
  @Roles('admin', 'bursar')
  createFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Body() body: CreateFeeStructureDto,
  ) {
    if (!req.user?.sub) throw new NotFoundException('User not found');
    // The service writes this arg verbatim as fee_structures.tenant_id (FKs
    // tenants(id)) — it must be the caller's tenant, NOT the user id (sub).
    // Missing tenant fails closed ('' matches nothing / rejected by the FK).
    return this.financialService.createFeeStructure(
      req.user.tenant_id ?? '',
      body as unknown as Record<string, unknown>,
    );
  }

  @Get('fee-structures')
  @ApiOperation({ summary: 'List all fee structures' })
  @Roles('admin', 'bursar', 'principal')
  findAllFeeStructures(@Request() req: AuthenticatedRequest) {
    if (!req.user?.sub) throw new NotFoundException('User not found');
    return this.financialService.findAllFeeStructures(req.user.tenant_id ?? '');
  }

  @Patch('fee-structures/:id')
  @ApiOperation({ summary: 'Update a fee structure' })
  @Roles('admin', 'bursar')
  updateFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateFeeStructureDto,
  ) {
    return this.financialService.updateFeeStructure(
      req.user.tenant_id ?? '',
      id,
      body as unknown as Record<string, unknown>,
    );
  }

  @Delete('fee-structures/:id')
  @ApiOperation({ summary: 'Delete a fee structure' })
  @Roles('admin', 'bursar')
  deleteFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.financialService.deleteFeeStructure(
      req.user.tenant_id ?? '',
      id,
    );
  }
}
