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
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { FeeStructuresService } from './fee-structures.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { FeeStructureListGuard } from './fee-structure-list.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { FinanceCreateFeeStructureDto } from './dto/create-fee-structure.dto';
import { FinanceUpdateFeeStructureDto } from './dto/update-fee-structure.dto';
import { FeeStructuresQueryDto } from './dto/finance-list-query.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';

const FEE_PROFILE_ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
] as const;

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard)
export class FinanceFeeStructuresController {
  constructor(private readonly feeService: FeeStructuresService) {}

  @Post('fee-structures')
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'Create a fee structure' })
  @Roles(...FEE_PROFILE_ROLES)
  createFeeStructure(
    @Request() req: RoleScopedRequest,
    @Body() data: FinanceCreateFeeStructureDto,
  ) {
    return this.feeService.create(
      req.user.sub,
      data,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }

  @Get('fee-structures')
  @ApiOperation({ summary: 'List all fee structures' })
  @UseGuards(FeeStructureListGuard)
  @Roles(...FEE_PROFILE_ROLES)
  findAllFeeStructures(
    @Request() req: RoleScopedRequest,
    @Query() query: FeeStructuresQueryDto,
  ) {
    return this.feeService.findAll(
      req.user.sub,
      query.academic_year_id,
      query.grade_level_id,
      { limit: query.limit ?? 25, after: query.after },
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }

  @Get('fee-structures/:id')
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'Get a fee structure by ID' })
  @Roles(...FEE_PROFILE_ROLES)
  findOneFeeStructure(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.feeService.findOne(
      req.user.sub,
      id,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }

  @Patch('fee-structures/:id')
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'Update a fee structure' })
  @Roles(...FEE_PROFILE_ROLES)
  updateFeeStructure(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: FinanceUpdateFeeStructureDto,
  ) {
    return this.feeService.update(
      req.user.sub,
      id,
      data,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }

  @Delete('fee-structures/:id')
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'Delete a fee structure' })
  @Roles(...FEE_PROFILE_ROLES)
  removeFeeStructure(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.feeService.remove(
      req.user.sub,
      id,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }
}
