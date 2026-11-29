import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import {
  EMPLOYMENT_CAPABILITIES,
  EMPLOYMENT_OPERATIONS,
} from '../common/capabilities/employment-relationships.capabilities';
import { NO_STAFF_ORGANIZATION_SCOPE } from './staff-organization-scope.helper';
import {
  EmploymentAdmissionGuard,
  EmploymentCapabilityGuard,
  EmploymentOperation,
} from './employment-relationships-capability.guard';
import { EmploymentRelationshipsTermsService } from './employment-relationships-terms.service';
import { EmploymentRelationshipsReadService } from './employment-relationships-read.service';
import {
  EmploymentRelationshipsCreateDto,
  EmploymentRelationshipsListQueryDto,
  EmploymentRelationshipsVersionDto,
} from './dto/employment-relationships.dto';
import {
  ApiEmploymentCreated,
  ApiEmploymentOk,
  ApiEmploymentPageOk,
  ApiEmploymentVersionCreated,
} from './employment-relationships-docs.helper';

/**
 * feature-17 employment relationships (BP-EMPLOYMENT-TERMS-001). Every route is
 * absent from the release profile, so EmploymentAdmissionGuard answers
 * `404 RELEASE.OPERATION.DISABLED` before auth or any domain read. When a
 * profile admits one, the per-operation capability (deny-by-default) still
 * decides; the role label below only resolves the caller's school scope.
 */
@ApiTags('HR Employment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability missing' })
@ApiNotFoundResponse({
  description: 'Unknown, out-of-scope or disabled operation',
})
@Controller('hr/employments')
@UseGuards(
  EmploymentAdmissionGuard,
  SupabaseGuard,
  RolesGuard,
  EmploymentCapabilityGuard,
)
@Roles(UserRole.ADMIN)
export class EmploymentRelationshipsController {
  constructor(
    private readonly terms: EmploymentRelationshipsTermsService,
    private readonly reads: EmploymentRelationshipsReadService,
  ) {}

  @Post()
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.CREATE,
    EMPLOYMENT_CAPABILITIES.EMPLOYMENT_CREATE,
  )
  @ApiEmploymentCreated()
  create(
    @Body() dto: EmploymentRelationshipsCreateDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.terms.create(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      dto,
      requireActorId(req.user?.sub),
    );
  }

  @Post(':id/versions')
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.VERSION,
    EMPLOYMENT_CAPABILITIES.EMPLOYMENT_VERSION,
  )
  @ApiEmploymentVersionCreated()
  addVersion(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EmploymentRelationshipsVersionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.terms.addVersion(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      id,
      dto,
      requireActorId(req.user?.sub),
    );
  }

  @Get()
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.LIST,
    EMPLOYMENT_CAPABILITIES.EMPLOYMENT_READ,
  )
  @ApiEmploymentPageOk()
  list(
    @Query() query: EmploymentRelationshipsListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reads.list(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      query,
      req.authorizedRoles ?? [],
    );
  }

  @Get(':id')
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.READ,
    EMPLOYMENT_CAPABILITIES.EMPLOYMENT_READ,
  )
  @ApiEmploymentOk()
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reads.findOne(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      id,
      req.authorizedRoles ?? [],
    );
  }
}
