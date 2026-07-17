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
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateRouteDto, UpdateRouteDto } from './dto/transport.dto';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantOrganizationId } from '../common/organization-tenant-guard';

// Roles allowed to see a route's full student roster on GET /routes/:id. A
// parent-only caller gets the route + stops without other families' children.
const STAFF_ROSTER_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'owner',
  'teacher',
  'hod',
];

@ApiTags('Transport')
@ApiBearerAuth('supabase-jwt')
@Controller('transport')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportRoutesController {
  constructor(
    private readonly transportService: TransportService,
    private readonly prisma: PrismaService,
  ) {}

  // ========== ROUTES ==========
  @Post('routes')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a transport route' })
  @ApiResponse({ status: 201, description: 'Route created' })
  async createRoute(@Body() data: CreateRouteDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    // organization_id is server-derived from the caller's tenant when the client
    // does not supply one (mirrors the tenant_id pattern). The service validates
    // an explicitly-supplied org against the tenant.
    const organizationId =
      data.organization_id ??
      (await resolveTenantOrganizationId(this.prisma, tenantId));
    return this.transportService.createRoute({
      ...data,
      organization_id: organizationId,
      tenant_id: tenantId,
    });
  }

  @Get('routes')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.PARENT)
  @ApiOperation({ summary: 'List all routes' })
  @ApiResponse({ status: 200, description: 'List of routes' })
  findAllRoutes(
    @Req() req: Request,
    @Query('vehicleRegistration') vehicleRegistration?: string,
    @Query('active') active?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.findAllRoutes(tenantId, {
      vehicleRegistration,
      active: active === 'true' ? true : active === 'false' ? false : undefined,
    });
  }

  @Get('routes/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.PARENT)
  @ApiOperation({ summary: 'Get route by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Route details' })
  findRoute(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const includeRoster = (req.userRoles ?? []).some((r) =>
      STAFF_ROSTER_ROLES.includes(r),
    );
    return this.transportService.findRouteById(id, tenantId, includeRoster);
  }

  @Patch('routes/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a route' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Route updated' })
  updateRoute(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateRouteDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.updateRoute(id, tenantId, data);
  }

  @Delete('routes/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a route' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Route deleted' })
  deleteRoute(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.deleteRoute(id, tenantId);
  }
}
