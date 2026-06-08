import {
  Controller,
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
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { Request } from 'express';
import { FinanceProcurementService } from './finance-procurement.service';
import {
  CreateRequisitionDto,
  UpdateRequisitionDto,
} from './dto/requisition.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance/procurement')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceProcurementController {
  constructor(private readonly procurement: FinanceProcurementService) {}

  private sub(req: Request): string {
    return req.user?.sub ?? '';
  }

  @Get('stats')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Procurement dashboard stats' })
  stats(@Req() req: Request) {
    return this.procurement.stats(this.sub(req));
  }

  @Get('requisitions')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'List purchase requisitions' })
  @ApiQuery({ name: 'limit', required: false })
  listRequisitions(@Req() req: Request, @Query('limit') limit?: string) {
    const nLimit = limit ? parseInt(limit, 10) : 20;
    return this.procurement.listRequisitions(
      this.sub(req),
      Number.isNaN(nLimit) ? 20 : nLimit,
    );
  }

  @Post('requisitions')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Create a purchase requisition' })
  createRequisition(@Req() req: Request, @Body() dto: CreateRequisitionDto) {
    return this.procurement.createRequisition(this.sub(req), dto);
  }

  @Patch('requisitions/:id')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Update a requisition status' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateRequisition(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRequisitionDto,
  ) {
    return this.procurement.updateRequisitionStatus(this.sub(req), id, dto);
  }

  @Get('orders')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'List purchase orders' })
  listOrders(@Req() req: Request) {
    return this.procurement.listOrders(this.sub(req));
  }

  @Get('suppliers')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'List suppliers' })
  listSuppliers(@Req() req: Request) {
    return this.procurement.listSuppliers(this.sub(req));
  }
}
