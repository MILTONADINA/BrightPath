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
import {
  CreateDormitoryDto,
  UpdateDormitoryDto,
  CreateRoomDto,
  UpdateRoomDto,
} from './dto/boarding.dto';

@ApiTags('Boarding')
@ApiBearerAuth('supabase-jwt')
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingController {
  constructor(private readonly boardingService: BoardingService) {}

  // ========== DORMITORIES ==========
  @Post('dormitories')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a new dormitory' })
  @ApiResponse({ status: 201, description: 'Dormitory created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  createDormitory(@Body() data: CreateDormitoryDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.boardingService.createDormitory({
      ...data,
      tenant_id: tenantId,
    } as unknown as Prisma.dormitoriesUncheckedCreateInput);
  }

  @Get('dormitories')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List all dormitories with optional filters' })
  @ApiQuery({ name: 'type', required: false })
  @ApiQuery({ name: 'isActive', required: false, enum: ['true', 'false'] })
  @ApiResponse({ status: 200, description: 'List of dormitories' })
  findAllDormitories(
    @Req() req: Request,
    @Query('type') type?: string,
    @Query('isActive') isActive?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.findAllDormitories(tenantId, {
      type,
      isActive:
        isActive === 'true' ? true : isActive === 'false' ? false : undefined,
    });
  }

  @Get('dormitories/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get dormitory details by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Dormitory details' })
  @ApiResponse({ status: 404, description: 'Dormitory not found' })
  findDormitory(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.findDormitoryById(id, tenantId);
  }

  @Patch('dormitories/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a dormitory' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Dormitory updated' })
  updateDormitory(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateDormitoryDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.updateDormitory(
      id,
      tenantId,
      data as unknown as Prisma.dormitoriesUncheckedUpdateInput,
    );
  }

  @Delete('dormitories/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a dormitory' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Dormitory deleted' })
  deleteDormitory(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.deleteDormitory(id, tenantId);
  }

  // ========== ROOMS ==========
  @Post('rooms')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a new room in a dormitory' })
  @ApiResponse({ status: 201, description: 'Room created' })
  createRoom(@Body() data: CreateRoomDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.createRoom(
      tenantId,
      data as unknown as Prisma.dormitory_roomsUncheckedCreateInput,
    );
  }

  @Get('rooms')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List all rooms, optionally filtered by dormitory' })
  @ApiQuery({ name: 'dormitoryId', required: false })
  @ApiResponse({ status: 200, description: 'List of rooms' })
  findAllRooms(
    @Req() req: Request,
    @Query('dormitoryId') dormitoryId?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.findAllRooms(tenantId, dormitoryId);
  }

  @Patch('rooms/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a room' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Room updated' })
  updateRoom(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateRoomDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.updateRoom(
      id,
      tenantId,
      data as unknown as Prisma.dormitory_roomsUncheckedUpdateInput,
    );
  }

  @Delete('rooms/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a room' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Room deleted' })
  deleteRoom(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.deleteRoom(id, tenantId);
  }
}
