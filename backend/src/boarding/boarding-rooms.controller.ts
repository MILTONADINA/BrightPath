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
  ParseIntPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { BoardingService } from './boarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateRoomDto, UpdateRoomDto } from './dto/boarding.dto';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('Boarding')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingRoomsController {
  constructor(private readonly boardingService: BoardingService) {}

  // ========== ROOMS ==========
  @Post('rooms')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a new room in a dormitory' })
  @ApiResponse({ status: 201, description: 'Room created' })
  createRoom(@Body() data: CreateRoomDto, @Req() req: BoardingRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.boardingService.createRoom(
      tenantId,
      data,
      boardingRequestScope(req),
    );
  }

  @Get('rooms')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List all rooms, optionally filtered by dormitory' })
  @ApiQuery({ name: 'dormitoryId', required: false })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'after', required: false })
  @ApiResponse({ status: 200, description: 'List of rooms' })
  findAllRooms(
    @Req() req: BoardingRequest,
    @Query('dormitoryId') dormitoryId?: string,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('after') after?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.boardingService.findAllRooms(
      tenantId,
      dormitoryId,
      { limit, after },
      boardingRequestScope(req),
    );
  }

  @Patch('rooms/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a room' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Room updated' })
  updateRoom(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateRoomDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.boardingService.updateRoom(
      id,
      tenantId,
      data,
      boardingRequestScope(req),
    );
  }

  @Delete('rooms/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a room' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Room deleted' })
  deleteRoom(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.boardingService.deleteRoom(
      id,
      tenantId,
      boardingRequestScope(req),
    );
  }
}
