import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { FeeStructuresService } from './fee-structures.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { FinanceCreateFeeStructureDto } from './dto/create-fee-structure.dto';
import { FinanceUpdateFeeStructureDto } from './dto/update-fee-structure.dto';
import { PaginationQueryDto } from '../common/dto/pagination.dto';

interface AuthenticatedRequest {
  user: { sub: string; tenant_id?: string };
}

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceFeeStructuresController {
  constructor(private readonly feeService: FeeStructuresService) {}

  @Post('fee-structures')
  @ApiOperation({ summary: 'Create a fee structure' })
  @Roles(UserRole.ADMIN)
  createFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Body() data: FinanceCreateFeeStructureDto,
  ) {
    return this.feeService.create(req.user.sub, data);
  }

  @Get('fee-structures')
  @ApiOperation({ summary: 'List all fee structures' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findAllFeeStructures(
    @Request() req: AuthenticatedRequest,
    @Query() _pagination: PaginationQueryDto,
    @Query('academic_year_id', new ParseUUIDPipe({ optional: true }))
    academicYearId?: string,
    @Query('grade_level_id', new ParseUUIDPipe({ optional: true }))
    gradeLevelId?: string,
  ) {
    return this.feeService.findAll(req.user.sub, academicYearId, gradeLevelId);
  }

  @Get('fee-structures/:id')
  @ApiOperation({ summary: 'Get a fee structure by ID' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findOneFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.feeService.findOne(req.user.sub, id);
  }

  @Patch('fee-structures/:id')
  @ApiOperation({ summary: 'Update a fee structure' })
  @Roles(UserRole.ADMIN)
  updateFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: FinanceUpdateFeeStructureDto,
  ) {
    return this.feeService.update(req.user.sub, id, data);
  }

  @Delete('fee-structures/:id')
  @ApiOperation({ summary: 'Delete a fee structure' })
  @Roles(UserRole.ADMIN)
  removeFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.feeService.remove(req.user.sub, id);
  }
}
