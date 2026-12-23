import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
  ParseIntPipe,
} from '@nestjs/common';
import { BoardingApiController } from './boarding-api-controller.decorator';
import { ApiOperation, ApiResponse, ApiParam, ApiQuery } from '@nestjs/swagger';
import { BoardingService } from './boarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateMessBillDto, UpdateMessBillDto } from './dto/boarding.dto';
import { BOARDING_WELFARE_MANAGE_ROLES } from './boarding-welfare.access';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { BoardingTertiaryAccommodationUnavailableGuard } from './boarding-owner-boundary.guard';

@BoardingApiController()
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingMessController {
  constructor(private readonly boardingService: BoardingService) {}

  @Post('mess-bills')
  @UseGuards(BoardingTertiaryAccommodationUnavailableGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @ApiOperation({ summary: 'Create a new mess bill' })
  @ApiResponse({ status: 201, description: 'Mess bill created' })
  createMessBill(@Body() data: CreateMessBillDto, @Req() req: BoardingRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.boardingService.createMessBill(
      { ...data, tenant_id: tenantId },
      boardingRequestScope(req),
    );
  }

  @Get('mess-bills')
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List mess bills with optional filters' })
  @ApiQuery({ name: 'hostelAllocationId', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'after', required: false })
  @ApiResponse({ status: 200, description: 'List of mess bills' })
  findMessBills(
    @Req() req: BoardingRequest,
    @Query('hostelAllocationId', new ParseUUIDPipe({ optional: true }))
    hostelAllocationId?: string,
    @Query('status') status?: string,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('after') after?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.boardingService.findMessBills(
      tenantId,
      {
        hostelAllocationId,
        status,
        ...(limit !== undefined ? { limit } : {}),
        ...(after ? { after } : {}),
      },
      boardingRequestScope(req),
    );
  }

  @Patch('mess-bills/:id')
  @UseGuards(BoardingTertiaryAccommodationUnavailableGuard)
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @ApiOperation({ summary: 'Update a mess bill' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Mess bill updated' })
  updateMessBill(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateMessBillDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.boardingService.updateMessBill(
      id,
      data,
      tenantId,
      boardingRequestScope(req),
    );
  }

  @Get('stats')
  @Roles(...BOARDING_WELFARE_MANAGE_ROLES)
  @ApiOperation({ summary: 'Get boarding statistics' })
  @ApiResponse({ status: 200, description: 'Boarding statistics' })
  getStats(@Req() req: BoardingRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.boardingService.getBoardingStats(
      tenantId,
      boardingRequestScope(req),
    );
  }
}
