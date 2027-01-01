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
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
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
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import {
  employmentReplayView,
  sessionOf,
} from './employment-write-fence.helper';
import * as Docs from './employment-relationships-docs.helper';

const exitReplayView = employmentReplayView(
  () => EMPLOYMENT_CAPABILITIES.EXIT_SCHEDULE,
);

/**
 * feature-17 boundary operations: one-partition staff data reads
 * (BP-EMPLOYMENT-DATA-PURPOSE-001), scheduled exits
 * (BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001) and verified linkages
 * (BP-EMPLOYMENT-IDENTITY-LINK-001). There is no
 * payroll route (BP-BLUEPRINT-0216-001).
 */
@ApiTags('HR Employment')
@ApiBearerAuth('supabase-jwt')
@Docs.ApiEmploymentRefusals()
@Controller('hr')
@UseGuards(EmploymentAdmissionGuard, SupabaseGuard, EmploymentCapabilityGuard)
export class EmploymentRelationshipsBoundaryController {
  constructor(
    private readonly reads: EmploymentRelationshipsReadService,
    private readonly exits: EmploymentRelationshipsExitService,
    private readonly linkages: EmploymentRelationshipsLinkageService,
  ) {}

  @Get('staff/:id/partitions/:partition')
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.PARTITION_READ,
    PARTITION_CAPABILITY,
  )
  @Docs.ApiPartitionReadOk()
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
  @UseGuards(RecentReauthGuard)
  @ReplayedThrough(exitReplayView)
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.EXIT_SCHEDULE,
    EMPLOYMENT_CAPABILITIES.EXIT_SCHEDULE,
  )
  @Docs.ApiExitScheduleCreated()
  scheduleExit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EmploymentRelationshipsExitDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.exits.scheduleGranted(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      id,
      dto,
      requireActorId(req.user?.sub),
      sessionOf(req),
    );
  }

  @Delete('employments/:id/exit')
  @UseGuards(RecentReauthGuard)
  @ReplayedThrough(exitReplayView)
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.EXIT_CANCEL,
    EMPLOYMENT_CAPABILITIES.EXIT_SCHEDULE,
  )
  @Docs.ApiExitCancelOk()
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
      new Date(),
      sessionOf(req),
    );
  }

  @Post('linkages')
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.LINKAGE_RECORD,
    EMPLOYMENT_CAPABILITIES.LINKAGE_VERIFY,
  )
  @Docs.ApiLinkageCreated()
  recordLinkage(
    @Body() dto: EmploymentRelationshipsLinkageDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.linkages.record(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      dto,
      requireActorId(req.user?.sub),
    );
  }
}
