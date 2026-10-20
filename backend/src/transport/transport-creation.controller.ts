import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRouteDto, CreateVehicleDto } from './dto/transport.dto';
import { TransportService } from './transport.service';
import {
  TransportRouteCreateResponse,
  TransportVehicleCreateResponse,
} from './transport-read-response.swagger';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { TransportTenantScopedApi } from './transport-tenant-controller.swagger';

@TransportTenantScopedApi()
@Controller('transport')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportCreationController {
  constructor(
    private readonly service: TransportService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('vehicles')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @TransportVehicleCreateResponse()
  createVehicle(@Body() data: CreateVehicleDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.service.createVehicle(
      { ...data, tenant_id: tenantId },
      requireActorId(req.user?.sub),
    );
  }

  @Post('routes')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @TransportRouteCreateResponse()
  async createRoute(@Body() data: CreateRouteDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const organizationId =
      data.organization_id ??
      (await resolveActorCapabilityOrganizationId(
        this.prisma,
        tenantId,
        requireActorId(req.user?.sub),
        ['admin', 'principal'],
      ));
    return this.service.createRoute(
      { ...data, organization_id: organizationId, tenant_id: tenantId },
      requireActorId(req.user?.sub),
    );
  }
}
