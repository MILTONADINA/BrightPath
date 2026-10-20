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
import { CreateDormitoryDto, UpdateDormitoryDto } from './dto/boarding.dto';
import { PrismaService } from '../prisma/prisma.service';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { BOARDING_WELFARE_READ_ROLES } from './boarding-welfare.access';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
@ApiTags('Boarding')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingController {
  constructor(
    private readonly boardingService: BoardingService,
    private readonly prisma: PrismaService,
  ) {}
  @Post('dormitories')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a new dormitory' })
  @ApiResponse({ status: 201, description: 'Dormitory created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  async createDormitory(
    @Body() data: CreateDormitoryDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const organizationId =
      data.organization_id ??
      (await resolveActorCapabilityOrganizationId(
        this.prisma,
        tenantId,
        requireActorId(req.user?.sub),
        ['admin', 'principal'],
      ));
    return this.boardingService.createDormitory(
      { ...data, organization_id: organizationId, tenant_id: tenantId },
      requireActorId(req.user?.sub),
      boardingRequestScope(req),
    );
  }
  @Get('dormitories')
  @Roles(...BOARDING_WELFARE_READ_ROLES)
  @ApiOperation({ summary: 'List all dormitories with optional filters' })
  @ApiQuery({ name: 'type', required: false })
  @ApiQuery({ name: 'isActive', required: false, enum: ['true', 'false'] })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'after', required: false })
  @ApiResponse({ status: 200, description: 'List of dormitories' })
  findAllDormitories(
    @Req() req: BoardingRequest,
    @Query('type') type?: string,
    @Query('isActive') isActive?: string,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('after') after?: string,
  ) {
    return this.boardingService.findAllDormitories(
      requireTenantId(req.user?.tenant_id),
      {
        type,
        isActive:
          isActive === 'true' ? true : isActive === 'false' ? false : undefined,
        ...(limit !== undefined ? { limit } : {}),
        ...(after ? { after } : {}),
      },
      boardingRequestScope(req),
    );
  }
  @Get('dormitories/:id')
  @Roles(...BOARDING_WELFARE_READ_ROLES)
  @ApiOperation({ summary: 'Get dormitory details by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Dormitory details' })
  @ApiResponse({ status: 404, description: 'Dormitory not found' })
  findDormitory(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: BoardingRequest,
  ) {
    return this.boardingService.findDormitoryById(
      id,
      requireTenantId(req.user?.tenant_id),
      boardingRequestScope(req),
    );
  }
  @Patch('dormitories/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a dormitory' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Dormitory updated' })
  updateDormitory(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateDormitoryDto,
    @Req() req: BoardingRequest,
  ) {
    return this.boardingService.updateDormitory(
      id,
      requireTenantId(req.user?.tenant_id),
      data,
      boardingRequestScope(req),
    );
  }

  @Delete('dormitories/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a dormitory' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Dormitory deleted' })
  deleteDormitory(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: BoardingRequest,
  ) {
    return this.boardingService.deleteDormitory(
      id,
      requireTenantId(req.user?.tenant_id),
      boardingRequestScope(req),
    );
  }
}
