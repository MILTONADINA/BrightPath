import {
  CanActivate,
  Controller,
  Injectable,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiBearerAuth,
  ApiParam,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { FinanceProcurementService } from './finance-procurement.service';
import {
  CreateRequisitionDto,
  UpdateRequisitionDto,
} from './dto/requisition.dto';
import { RequisitionPageQueryDto } from './dto/requisition-page-query.dto';
import { RequisitionPageResponseDto } from './dto/finance-page-response.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';

import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

// FR-031.a: keep old client bindings and records, not an alternative
// label-authorized purchase or supplier path. Refuse before any role read.
@Injectable()
class LegacyProcurementDisabledGuard implements CanActivate {
  canActivate(): never {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'Use the school purchasing workflow.',
    );
  }
}

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance/procurement')
@UseGuards(SupabaseGuard, LegacyProcurementDisabledGuard, RolesGuard)
export class FinanceProcurementController {
  constructor(private readonly procurement: FinanceProcurementService) {}

  private sub(req: RoleScopedRequest): string {
    return requireActorId(req.user?.sub);
  }

  @Get('stats')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Procurement dashboard stats' })
  stats(@Req() req: RoleScopedRequest) {
    return this.procurement.stats(this.sub(req), req.organizationScope);
  }

  @Get('requisitions')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'List purchase requisitions (one bounded page)' })
  @ApiOkResponse({ type: RequisitionPageResponseDto })
  listRequisitions(
    @Req() req: RoleScopedRequest,
    @Query() query: RequisitionPageQueryDto,
  ) {
    return this.procurement.listRequisitions(
      this.sub(req),
      query.limit ?? 20,
      req.organizationScope,
      query.after,
    );
  }

  @Post('requisitions')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Create a purchase requisition' })
  createRequisition(
    @Req() req: RoleScopedRequest,
    @Body() dto: CreateRequisitionDto,
  ) {
    return this.procurement.createRequisition(
      this.sub(req),
      dto,
      req.organizationScope,
    );
  }

  @Patch('requisitions/:id')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Update a requisition status' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateRequisition(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRequisitionDto,
  ) {
    return this.procurement.updateRequisitionStatus(
      this.sub(req),
      id,
      dto,
      req.organizationScope,
    );
  }

  @Get('orders')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'List purchase orders' })
  listOrders(@Req() req: RoleScopedRequest) {
    return this.procurement.listOrders(this.sub(req), req.organizationScope);
  }

  @Get('suppliers')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'List suppliers' })
  listSuppliers(@Req() req: RoleScopedRequest) {
    return this.procurement.listSuppliers(this.sub(req), req.organizationScope);
  }
}
