import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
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
  IsNumber,
  IsOptional,
  IsUUID,
  Min,
  Max,
} from 'class-validator';

// ============================================================================
// DTOs
// ============================================================================

export class CreateFeeStructureDto {
  @IsNotEmpty() @IsString() name!: string;
  @IsOptional() @IsUUID() academic_year_id?: string;
  @IsOptional() @IsUUID() grade_level_id?: string;
  @IsNotEmpty() @IsNumber() @Min(0.01) @Max(10_000_000) amount!: number;
  @IsOptional() @IsString() fee_type?: string;
  @IsOptional() @IsString() description?: string;
}

export class UpdateFeeStructureDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsUUID() academic_year_id?: string;
  @IsOptional() @IsUUID() grade_level_id?: string;
  @IsOptional() @IsNumber() @Min(0) @Max(10_000_000) amount?: number;
  @IsOptional() @IsString() fee_type?: string;
  @IsOptional() @IsString() description?: string;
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
    return this.financialService.createFeeStructure(
      req.user.sub,
      body as unknown as Record<string, unknown>,
    );
  }

  @Get('fee-structures')
  @ApiOperation({ summary: 'List all fee structures' })
  @Roles('admin', 'bursar', 'principal')
  findAllFeeStructures(@Request() req: AuthenticatedRequest) {
    if (!req.user?.sub) throw new NotFoundException('User not found');
    return this.financialService.findAllFeeStructures(req.user.sub);
  }

  @Patch('fee-structures/:id')
  @ApiOperation({ summary: 'Update a fee structure' })
  @Roles('admin', 'bursar')
  updateFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: UpdateFeeStructureDto,
  ) {
    return this.financialService.updateFeeStructure(
      req.user.sub,
      id,
      body as unknown as Record<string, unknown>,
    );
  }

  @Delete('fee-structures/:id')
  @ApiOperation({ summary: 'Delete a fee structure' })
  @Roles('admin', 'bursar')
  deleteFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.financialService.deleteFeeStructure(req.user.sub, id);
  }
}
