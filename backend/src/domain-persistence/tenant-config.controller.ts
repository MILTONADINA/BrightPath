import { Body, Controller, Param, Put, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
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
import { rolesForDomainPersistenceCapability } from '../common/capabilities/domain-persistence.capabilities';
import { domainPersistenceActor } from './domain-persistence-identity.helper';
import { CONFIG_WRITE_THROTTLE } from './domain-persistence-throttle';
import {
  DomainPersistencePutTenantConfigDto,
  DomainPersistenceTenantConfigKeyParamsDto,
  DomainPersistenceTenantConfigVersionView,
} from './dto/domain-persistence-config.dto';
import { TenantConfigVersionService } from './tenant-config-version.service';

/**
 * BP-TENANT-CONFIG-VERSION-001: write a versioned tenant override for one
 * leaf school. `settings.config.write` has no grant yet (the key registry is
 * undecided), so the route denies every caller until both are decided.
 */
@ApiTags('Settings')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('settings/tenant-config')
@UseGuards(SupabaseGuard, RolesGuard)
export class TenantConfigController {
  constructor(private readonly configs: TenantConfigVersionService) {}

  @Put(':key')
  @Roles(...rolesForDomainPersistenceCapability('settings.config.write'))
  @Throttle(CONFIG_WRITE_THROTTLE)
  @ApiOperation({ summary: 'Write a new version of a tenant configuration override' })
  @ApiOkResponse({ type: DomainPersistenceTenantConfigVersionView })
  @ApiNotFoundResponse({ description: 'School not found in scope' })
  @ApiConflictResponse({ description: 'base_version is stale' })
  @ApiUnprocessableEntityResponse({ description: 'Unknown key or invalid value' })
  put(
    @Req() req: RoleScopedRequest,
    @Param() params: DomainPersistenceTenantConfigKeyParamsDto,
    @Body() dto: DomainPersistencePutTenantConfigDto,
  ) {
    return this.configs.put(domainPersistenceActor(req), params.key, dto);
  }
}
