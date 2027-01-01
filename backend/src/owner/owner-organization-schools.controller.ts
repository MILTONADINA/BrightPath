import { RetiredSchoolCreation } from '../tenancy-lifecycle/retired-school-write.guard';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateSchoolDto } from './dto/create-school.dto';
import {
  AvailablePrincipalResponseDto,
  OwnerSchoolProvisioningResponseDto,
  OwnerSchoolResponseDto,
} from './dto/owner-school-response.dto';
import { OwnerService } from './owner.service';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('Owner')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('owner/organizations')
@UseGuards(SupabaseGuard, RolesGuard)
export class OwnerOrganizationSchoolsController {
  constructor(private readonly ownerService: OwnerService) {}

  @Get(':id/schools')
  @ApiOperation({ summary: 'List schools under an organization' })
  @ApiOkResponse({ type: [OwnerSchoolResponseDto] })
  @Roles(UserRole.OWNER)
  findOrganizationSchools(
    @Param('id', ParseUUIDPipe) organizationId: string,
    @Req() req: Request,
  ) {
    return this.ownerService.findOrganizationSchools(
      organizationId,
      requireTenantId(req.user?.tenant_id),
    );
  }

  @Post(':id/schools')
  @UseGuards(RetiredSchoolCreation)
  @ApiOperation({ summary: 'Create a school under an organization' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Stable identity for this logical school creation',
  })
  @ApiCreatedResponse({ type: OwnerSchoolResponseDto })
  @Roles(UserRole.OWNER)
  createSchool(
    @Param('id', ParseUUIDPipe) organizationId: string,
    @Body() dto: CreateSchoolDto,
    @Req() req: Request,
  ) {
    const rawOperationKey =
      req.headers['idempotency-key'] ?? req.headers['x-idempotency-key'];
    const operationKey = Array.isArray(rawOperationKey)
      ? rawOperationKey[0]
      : (rawOperationKey ?? '');
    return this.ownerService.createSchool(
      organizationId,
      requireTenantId(req.user?.tenant_id),
      dto,
      requireActorId(req.user?.sub),
      operationKey,
    );
  }

  @Post(':id/schools/provisioning/:operationKey/reconcile')
  @HttpCode(200)
  @ApiOperation({ summary: 'Reconcile an exact school creation request' })
  @ApiOkResponse({ type: OwnerSchoolProvisioningResponseDto })
  @Roles(UserRole.OWNER)
  findSchoolProvisioning(
    @Param('id', ParseUUIDPipe) organizationId: string,
    @Param('operationKey') operationKey: string,
    @Body() dto: CreateSchoolDto,
    @Req() req: Request,
  ) {
    return this.ownerService.findSchoolProvisioning(
      organizationId,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      operationKey,
      dto,
    );
  }

  @Get(':id/available-principals')
  @ApiOperation({ summary: 'Get available principals for an organization' })
  @ApiOkResponse({ type: [AvailablePrincipalResponseDto] })
  @Roles(UserRole.OWNER)
  getAvailablePrincipals(
    @Param('id', ParseUUIDPipe) organizationId: string,
    @Req() req: Request,
  ) {
    return this.ownerService.getAvailablePrincipals(
      organizationId,
      requireTenantId(req.user?.tenant_id),
    );
  }
}
