import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { rolesForDomainPersistenceCapability as rolesFor } from '../common/capabilities/domain-persistence.capabilities';
import { domainPersistenceOperator } from './domain-persistence-identity.helper';
import { LIFECYCLE_THROTTLE, PROVISION_THROTTLE } from './domain-persistence-throttle';
import {
  DomainPersistenceProvisionIntentParamsDto,
  DomainPersistenceProvisionResultView,
  DomainPersistenceProvisionTenantDto,
} from './dto/domain-persistence-provision.dto';
import {
  DomainPersistenceArchiveTenantDto,
  DomainPersistenceRestoreTenantDto,
  DomainPersistenceTenantLifecycleView,
} from './dto/domain-persistence-lifecycle.dto';
import { TenantLifecycleService } from './tenant-lifecycle.service';
import { TenantProvisioningService } from './tenant-provisioning.service';

/**
 * FR-003: the closed class a caller admitted by the `tenant.provision`
 * capability holds. Derived from the route guard, never from the request.
 * The subject-owner recovery read is not wired (open question: no subject
 * proof contract for status reads), so only operators reach it.
 */
const PROVISIONING_OPERATOR = Object.freeze({ catalogueClasses: ['PROVISIONING'] as const });

/**
 * Feature 14 platform-operator control plane: tenant provisioning (status and
 * idempotent replay) and archive/restore. Ordinary tenant roles never hold
 * these capabilities; the target tenant is a path parameter selected by the
 * operator, never derived from a tenant JWT.
 */
@ApiTags('Platform')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('platform/tenants')
@UseGuards(SupabaseGuard, RolesGuard)
export class TenantPlatformLifecycleController {
  constructor(
    private readonly provisioning: TenantProvisioningService,
    private readonly lifecycle: TenantLifecycleService,
  ) {}

  @Post('provision')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...rolesFor('tenant.provision'))
  @Throttle(PROVISION_THROTTLE)
  @ApiOperation({ summary: 'Provision one standalone tenant aggregate (idempotent by intent_id)' })
  @ApiCreatedResponse({ type: DomainPersistenceProvisionResultView })
  @ApiConflictResponse({ description: 'Subject or intent conflict, or the tenant is archived' })
  @ApiUnprocessableEntityResponse({ description: 'Invalid profile input' })
  provision(@Req() req: RoleScopedRequest, @Body() dto: DomainPersistenceProvisionTenantDto) {
    return this.provisioning.provision(domainPersistenceOperator(req).actorId, dto);
  }

  @Get('provision/:intentId')
  @Roles(...rolesFor('tenant.provision'))
  @ApiOperation({ summary: 'Read a provisioning intent state and recovery hint' })
  @ApiOkResponse({ type: DomainPersistenceProvisionResultView })
  @ApiNotFoundResponse({ description: 'Unknown intent or not disclosed to this caller' })
  status(@Param() params: DomainPersistenceProvisionIntentParamsDto) {
    return this.provisioning.status(PROVISIONING_OPERATOR, params.intentId);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  @Roles(...rolesFor('tenant.archive'))
  @Throttle(LIFECYCLE_THROTTLE)
  @ApiOperation({ summary: 'Archive an inactive tenant (reversible; deletes nothing)' })
  @ApiOkResponse({ type: DomainPersistenceTenantLifecycleView })
  @ApiNotFoundResponse({ description: 'Tenant not found' })
  @ApiConflictResponse({ description: 'Forbidden or undecided lifecycle edge (TENANT.LIFECYCLE.EDGE_FORBIDDEN)' })
  archive(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DomainPersistenceArchiveTenantDto,
  ) {
    return this.lifecycle.archive(domainPersistenceOperator(req).actorId, id, dto);
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  @Roles(...rolesFor('tenant.restore'))
  @Throttle(LIFECYCLE_THROTTLE)
  @ApiOperation({ summary: 'Restore an archived tenant with identity, scope and history intact' })
  @ApiOkResponse({ type: DomainPersistenceTenantLifecycleView })
  @ApiNotFoundResponse({ description: 'Tenant not found' })
  @ApiConflictResponse({ description: 'Tenant is not archived' })
  restore(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DomainPersistenceRestoreTenantDto,
  ) {
    return this.lifecycle.restore(domainPersistenceOperator(req).actorId, id, dto);
  }
}
