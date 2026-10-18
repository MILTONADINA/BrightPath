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
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { FinancialService } from './financial.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  CreateFeeStructureDto,
  UpdateFeeStructureDto,
} from './financial-fee-structures.dto';
import { requireTenantId } from '../common/require-tenant-id';

export {
  CreateFeeStructureDto,
  UpdateFeeStructureDto,
} from './financial-fee-structures.dto';

@ApiTags('Financial')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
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
    @Request() req: RoleScopedRequest,
    @Body() body: CreateFeeStructureDto,
  ) {
    if (!req.user?.sub) throw new NotFoundException('User not found');
    // The service writes this arg verbatim as fee_structures.tenant_id (FKs
    // tenants(id)) — it must be the caller's tenant, NOT the user id (sub).
    // Missing tenant fails closed ('' matches nothing / rejected by the FK).
    return this.financialService.createFeeStructure(
      requireTenantId(req.user.tenant_id),
      body as unknown as Record<string, unknown>,
      req.organizationScope,
    );
  }

  @Get('fee-structures')
  @ApiOperation({ summary: 'List all fee structures' })
  @Roles('admin', 'bursar', 'principal')
  findAllFeeStructures(@Request() req: RoleScopedRequest) {
    if (!req.user?.sub) throw new NotFoundException('User not found');
    return this.financialService.findAllFeeStructures(
      requireTenantId(req.user.tenant_id),
      req.organizationScope,
    );
  }

  @Patch('fee-structures/:id')
  @ApiOperation({ summary: 'Update a fee structure' })
  @Roles('admin', 'bursar')
  updateFeeStructure(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateFeeStructureDto,
  ) {
    return this.financialService.updateFeeStructure(
      requireTenantId(req.user.tenant_id),
      id,
      body as unknown as Record<string, unknown>,
      req.organizationScope,
    );
  }

  @Delete('fee-structures/:id')
  @ApiOperation({ summary: 'Delete a fee structure' })
  @Roles('admin', 'bursar')
  deleteFeeStructure(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.financialService.deleteFeeStructure(
      requireTenantId(req.user.tenant_id),
      id,
      req.organizationScope,
    );
  }
}
