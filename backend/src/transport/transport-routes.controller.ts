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
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateRouteDto, UpdateRouteDto } from './dto/transport.dto';
import { PrismaService } from '../prisma/prisma.service';
import { resolveActorOrganizationId } from '../common/organization-tenant-guard';
import {
  assignedTransportIds,
  assertAssignedTransportId,
  requiresDriverAssignment,
} from './transport-driver-scope.helper';

type RoleAwareRequest = Request & { authorizedRoles?: string[] };

const STAFF_ROSTER_ROLES = new Set([
  'admin',
  'school_admin',
  'principal',
  'owner',
  'teacher',
  'hod',
]);

@ApiTags('Transport')
@ApiBearerAuth('supabase-jwt')
@Controller('transport')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportRoutesController {
  constructor(
    private readonly transportService: TransportService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('routes')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  async createRoute(@Body() data: CreateRouteDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    const organizationId =
      data.organization_id ??
      (await resolveActorOrganizationId(
        this.prisma,
        tenantId,
        req.user?.sub ?? '',
      ));
    return this.transportService.createRoute(
      { ...data, organization_id: organizationId, tenant_id: tenantId },
      req.user?.sub ?? '',
    );
  }

  @Get('routes')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.TRANSPORT_OFFICER,
    UserRole.DRIVER,
  )
  async findAllRoutes(
    @Req() req: RoleAwareRequest,
    @Query('vehicleRegistration') vehicleRegistration?: string,
    @Query('active') active?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (requiresDriverAssignment(req.authorizedRoles)) {
      const { routeIds } = await assignedTransportIds(
        this.prisma,
        req.user?.sub ?? '',
        tenantId,
      );
      return Promise.all(
        routeIds.map((id) =>
          this.transportService.findRouteById(id, tenantId, false),
        ),
      );
    }
    return this.transportService.findAllRoutes(tenantId, {
      vehicleRegistration,
      active: active === 'true' ? true : active === 'false' ? false : undefined,
    });
  }

  @Get('routes/:id')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.TRANSPORT_OFFICER,
    UserRole.DRIVER,
  )
  async findRoute(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleAwareRequest,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (requiresDriverAssignment(req.authorizedRoles)) {
      await assertAssignedTransportId(
        this.prisma,
        req.user?.sub ?? '',
        tenantId,
        'route',
        id,
      );
    }
    const includeRoster = (req.userRoles ?? []).some((r) =>
      STAFF_ROSTER_ROLES.has(r),
    );
    return this.transportService.findRouteById(id, tenantId, includeRoster);
  }

  @Patch('routes/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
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
  deleteRoute(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.deleteRoute(id, tenantId);
  }
}
