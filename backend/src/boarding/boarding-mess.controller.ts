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
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { BoardingService } from './boarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateMessBillDto, UpdateMessBillDto } from './dto/boarding.dto';

@ApiTags('Boarding')
@ApiBearerAuth('supabase-jwt')
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingMessController {
  constructor(private readonly boardingService: BoardingService) {}

  @Post('mess-bills')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @ApiOperation({ summary: 'Create a new mess bill' })
  @ApiResponse({ status: 201, description: 'Mess bill created' })
  createMessBill(@Body() data: CreateMessBillDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.boardingService.createMessBill({
      ...data,
      tenant_id: tenantId,
    } as unknown as Prisma.mess_billsUncheckedCreateInput);
  }

  @Get('mess-bills')
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List mess bills with optional filters' })
  @ApiQuery({ name: 'hostelAllocationId', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiResponse({ status: 200, description: 'List of mess bills' })
  findMessBills(
    @Req() req: Request,
    @Query('hostelAllocationId') hostelAllocationId?: string,
    @Query('status') status?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.findMessBills(tenantId, {
      hostelAllocationId,
      status,
    });
  }

  @Patch('mess-bills/:id')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @ApiOperation({ summary: 'Update a mess bill' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Mess bill updated' })
  updateMessBill(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateMessBillDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.updateMessBill(
      id,
      data as unknown as Prisma.mess_billsUncheckedUpdateInput,
      tenantId,
    );
  }

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get boarding statistics' })
  @ApiResponse({ status: 200, description: 'Boarding statistics' })
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.getBoardingStats(tenantId);
  }
}
