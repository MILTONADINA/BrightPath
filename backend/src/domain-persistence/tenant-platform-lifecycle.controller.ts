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
import { SkipRoles } from '../auth/skip-roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { rolesForDomainPersistenceCapability as rolesFor } from '../common/capabilities/domain-persistence.capabilities';
import { domainPersistenceOperator } from './domain-persistence-identity.helper';
import {
  LIFECYCLE_THROTTLE,
  PROVISION_THROTTLE,
} from './domain-persistence-throttle';
import {
  DomainPersistenceProvisionIntentParamsDto,
  DomainPersistenceProvisionTenantDto,
} from './dto/domain-persistence-provision.dto';
import {
  DomainPersistenceArchiveTenantDto,
  DomainPersistenceRestoreTenantDto,
} from './dto/domain-persistence-lifecycle.dto';
import { TenantLifecycleService } from './tenant-lifecycle.service';
import { TenantProvisioningService } from './tenant-provisioning.service';
import { TenantProvisioningOperatorGuard } from './tenant-provisioning-operator.guard';
import {
  TenantProvisioningStepUpGuard,
  provisioningElevationUse,
} from './tenant-provisioning-step-up.guard';
import * as docs from './tenant-platform-lifecycle.swagger';

/**
 * FR-003: the closed class a caller admitted by the `tenant.provision`
 * capability holds. Derived from the route guard, never from the request.
 * The subject-owner recovery read is not wired (open question: no subject
 * proof contract for status reads), so only operators reach it.
 */
const PROVISIONING_OPERATOR = Object.freeze({
  catalogueClasses: ['PROVISIONING'] as const,
});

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
  @UseGuards(TenantProvisioningStepUpGuard)
  @HttpCode(HttpStatus.CREATED)
  @SkipRoles()
  @Throttle(PROVISION_THROTTLE)
  @ApiOperation(docs.PROVISION_OP)
  @ApiCreatedResponse(docs.PROVISION_CREATED)
  @ApiConflictResponse(docs.PROVISION_CONFLICT)
  @ApiUnprocessableEntityResponse(docs.PROVISION_UNPROCESSABLE)
  provision(
    @Req() req: RoleScopedRequest,
    @Body() dto: DomainPersistenceProvisionTenantDto,
  ) {
    return this.provisioning.provision(
      domainPersistenceOperator(req).actorId,
      dto,
      provisioningElevationUse(req),
    );
  }

  @Get('provision/:intentId')
  @UseGuards(TenantProvisioningOperatorGuard)
  @SkipRoles()
  @ApiOperation(docs.STATUS_OP)
  @ApiOkResponse(docs.STATUS_OK)
  @ApiNotFoundResponse(docs.STATUS_NOT_FOUND)
  status(@Param() params: DomainPersistenceProvisionIntentParamsDto) {
    return this.provisioning.status(PROVISIONING_OPERATOR, params.intentId);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  @Roles(...rolesFor('tenant.archive'))
  @Throttle(LIFECYCLE_THROTTLE)
  @ApiOperation(docs.ARCHIVE_OP)
  @ApiOkResponse(docs.ARCHIVE_OK)
  @ApiNotFoundResponse(docs.ARCHIVE_NOT_FOUND)
  @ApiConflictResponse(docs.ARCHIVE_CONFLICT)
  archive(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DomainPersistenceArchiveTenantDto,
  ) {
    return this.lifecycle.archive(
      domainPersistenceOperator(req).actorId,
      id,
      dto,
    );
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  @Roles(...rolesFor('tenant.restore'))
  @Throttle(LIFECYCLE_THROTTLE)
  @ApiOperation(docs.RESTORE_OP)
  @ApiOkResponse(docs.RESTORE_OK)
  @ApiNotFoundResponse(docs.RESTORE_NOT_FOUND)
  @ApiConflictResponse(docs.RESTORE_CONFLICT)
  restore(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DomainPersistenceRestoreTenantDto,
  ) {
    return this.lifecycle.restore(
      domainPersistenceOperator(req).actorId,
      id,
      dto,
    );
  }
}
