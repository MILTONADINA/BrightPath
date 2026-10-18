import {
  BadRequestException,
  Body,
  Controller,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRouteDto, CreateVehicleDto } from './dto/transport.dto';
import { TransportService } from './transport.service';

@ApiTags('Transport')
@ApiBearerAuth('supabase-jwt')
@Controller('transport')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportCreationController {
  constructor(
    private readonly service: TransportService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('vehicles')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a vehicle' })
  createVehicle(@Body() data: CreateVehicleDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.service.createVehicle(
      { ...data, tenant_id: tenantId },
      req.user?.sub ?? '',
    );
  }

  @Post('routes')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  async createRoute(@Body() data: CreateRouteDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    const organizationId =
      data.organization_id ??
      (await resolveActorCapabilityOrganizationId(
        this.prisma,
        tenantId,
        req.user?.sub ?? '',
        ['admin', 'principal'],
      ));
    return this.service.createRoute(
      { ...data, organization_id: organizationId, tenant_id: tenantId },
      req.user?.sub ?? '',
    );
  }
}
