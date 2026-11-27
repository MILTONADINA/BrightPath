import {
  Body,
  Controller,
  Delete,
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
  ApiOperation,
  ApiResponse,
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
  PARTITION_CAPABILITY,
} from './employment-relationships-capability.guard';
import { EmploymentRelationshipsReadService } from './employment-relationships-read.service';
import { EmploymentRelationshipsExitService } from './employment-relationships-exit.service';
import { EmploymentRelationshipsLinkageService } from './employment-relationships-linkage.service';
import {
  EmploymentRelationshipsCancelExitDto,
  EmploymentRelationshipsExitDto,
  EmploymentRelationshipsLinkageDto,
  EmploymentRelationshipsPartitionParamsDto,
  EmploymentRelationshipsPartitionQueryDto,
} from './dto/employment-relationships.dto';

/**
 * feature-17 boundary operations: one-partition staff data reads
 * (BP-EMPLOYMENT-DATA-PURPOSE-001), scheduled exits
 * (BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001) and verified linkages
 * (BP-EMPLOYMENT-IDENTITY-LINK-001). Disabled in every profile; there is no
 * payroll route (BP-BLUEPRINT-0216-001).
 */
@ApiTags('HR Employment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability missing' })
@ApiNotFoundResponse({ description: 'Unknown, out-of-scope or disabled operation' })
@Controller('hr')
@UseGuards(EmploymentAdmissionGuard, SupabaseGuard, RolesGuard, EmploymentCapabilityGuard)
@Roles(UserRole.ADMIN)
export class EmploymentRelationshipsBoundaryController {
  constructor(
    private readonly reads: EmploymentRelationshipsReadService,
    private readonly exits: EmploymentRelationshipsExitService,
    private readonly linkages: EmploymentRelationshipsLinkageService,
  ) {}

  @Get('staff/:id/partitions/:partition')
  @EmploymentOperation(EMPLOYMENT_OPERATIONS.PARTITION_READ, PARTITION_CAPABILITY)
  @ApiOperation({ summary: 'Read one purpose partition of a staff member (audited)' })
  @ApiResponse({ status: 200, description: 'Rows of that partition only' })
  readPartition(
    @Param() params: EmploymentRelationshipsPartitionParamsDto,
    @Query() query: EmploymentRelationshipsPartitionQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reads.readPartition(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      params.id,
      params.partition,
      query.purpose,
      requireActorId(req.user?.sub),
    );
  }

  @Post('employments/:id/exit')
  @EmploymentOperation(EMPLOYMENT_OPERATIONS.EXIT_SCHEDULE, EMPLOYMENT_CAPABILITIES.EXIT_SCHEDULE)
  @ApiOperation({ summary: 'Schedule an exit at an effective instant (fences nothing now)' })
  @ApiResponse({ status: 201, description: 'Exit scheduled' })
  @ApiResponse({ status: 409, description: 'Exit already scheduled or intent reuse' })
  scheduleExit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EmploymentRelationshipsExitDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.exits.schedule(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      id,
      dto,
      requireActorId(req.user?.sub),
    );
  }

  @Delete('employments/:id/exit')
  @EmploymentOperation(EMPLOYMENT_OPERATIONS.EXIT_CANCEL, EMPLOYMENT_CAPABILITIES.EXIT_SCHEDULE)
  @ApiOperation({ summary: 'Cancel a scheduled exit before its boundary' })
  @ApiResponse({ status: 200, description: 'Exit cancelled' })
  @ApiResponse({ status: 409, description: 'No cancellable exit' })
  cancelExit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EmploymentRelationshipsCancelExitDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.exits.cancel(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      id,
      dto,
      requireActorId(req.user?.sub),
    );
  }

  @Post('linkages')
  @EmploymentOperation(EMPLOYMENT_OPERATIONS.LINKAGE_RECORD, EMPLOYMENT_CAPABILITIES.LINKAGE_VERIFY)
  @ApiOperation({ summary: 'Record a verified person/account/employment link with proof' })
  @ApiResponse({ status: 201, description: 'Link recorded' })
  @ApiResponse({ status: 422, description: 'Proof or distinct verifier missing' })
  recordLinkage(@Body() dto: EmploymentRelationshipsLinkageDto, @Req() req: RoleScopedRequest) {
    return this.linkages.record(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      dto,
      requireActorId(req.user?.sub),
    );
  }
}
