import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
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
import { EmploymentRelationshipsDuplicatesService } from './employment-relationships-duplicates.service';
import {
  EmploymentRelationshipsDuplicateSignalPageDto,
  EmploymentRelationshipsDuplicateSignalsQueryDto,
  EmploymentRelationshipsLinkageListQueryDto,
  EmploymentRelationshipsLinkagePageDto,
} from './dto/employment-relationships.dto';

/**
 * feature-17 linkage review reads (US-17.4, FR-015,
 * BP-EMPLOYMENT-IDENTITY-LINK-001). Both routes are reads: neither can create
 * a merge, account, payee, bank destination or link. Same guard chain as the
 * boundary controller: the admission guard runs first, so while the release
 * profile admits neither operation both answer 404 RELEASE.OPERATION.DISABLED
 * before any auth or domain read.
 */
@ApiTags('HR Employment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability missing' })
@ApiNotFoundResponse({
  description: 'Unknown, out-of-scope or disabled operation',
})
@Controller('hr/linkages')
@UseGuards(
  EmploymentAdmissionGuard,
  SupabaseGuard,
  RolesGuard,
  EmploymentCapabilityGuard,
)
@Roles(UserRole.ADMIN)
export class EmploymentRelationshipsLinkageController {
  constructor(
    private readonly duplicates: EmploymentRelationshipsDuplicatesService,
  ) {}

  @Get('possible-duplicates')
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.DUPLICATE_SIGNALS,
    EMPLOYMENT_CAPABILITIES.LINKAGE_READ,
  )
  @ApiOperation({
    summary: 'Possible-duplicate signals between staff records of one school',
    description:
      'Each signal names two opaque staff ids and the matching attribute classes only, ' +
      'never the values. Nothing is merged or linked.',
  })
  @ApiOkResponse({ type: EmploymentRelationshipsDuplicateSignalPageDto })
  possibleDuplicates(
    @Query() query: EmploymentRelationshipsDuplicateSignalsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.duplicates.possibleDuplicates(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      query,
    );
  }

  @Get()
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.LINKAGE_LIST,
    EMPLOYMENT_CAPABILITIES.LINKAGE_READ,
  )
  @ApiOperation({ summary: 'Keyset page of recorded links of one school' })
  @ApiOkResponse({ type: EmploymentRelationshipsLinkagePageDto })
  listLinkages(
    @Query() query: EmploymentRelationshipsLinkageListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.duplicates.listLinkages(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      query,
    );
  }
}
