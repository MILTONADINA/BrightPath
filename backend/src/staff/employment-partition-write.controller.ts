import { Body, Controller, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  EMPLOYMENT_OPERATIONS,
  partitionWriteCapability,
  type StaffDataPartition,
} from '../common/capabilities/employment-relationships.capabilities';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { EmploymentPartitionWriteDto } from './dto/employment-partition-write.dto';
import { EmploymentRelationshipsPartitionParamsDto } from './dto/employment-relationships.dto';
import { EmploymentPartitionWriteAnswerDto } from './dto/employment-linkage-proposal.dto';
import { EmploymentPartitionWriteService } from './employment-partition-write.service';
import {
  EmploymentAdmissionGuard,
  EmploymentCapabilityGuard,
  EmploymentOperation,
  PARTITION_WRITE_CAPABILITY,
} from './employment-relationships-capability.guard';
import * as Docs from './employment-relationships-docs.helper';
import {
  employmentActor,
  employmentReplayView,
} from './employment-write-fence.helper';
import { NO_STAFF_ORGANIZATION_SCOPE } from './staff-organization-scope.helper';

const replayView = employmentReplayView(({ partition }) =>
  partitionWriteCapability(partition as StaffDataPartition),
);

/** Feature 17 CAP-PARTITION-WRITE. */
@ApiTags('HR Employment')
@ApiBearerAuth('supabase-jwt')
@Docs.ApiEmploymentRefusals()
@Controller('hr/employments')
@UseGuards(EmploymentAdmissionGuard, SupabaseGuard, EmploymentCapabilityGuard)
export class EmploymentPartitionWriteController {
  constructor(private readonly writes: EmploymentPartitionWriteService) {}

  @Post(':id/partitions/:partition')
  @ReplayedThrough(replayView)
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.PARTITION_WRITE,
    PARTITION_WRITE_CAPABILITY,
  )
  @ApiOperation({ summary: 'Record the values of one staff data partition' })
  @ProjectedResponse(EmploymentPartitionWriteAnswerDto, { created: true })
  write(
    @Param() params: EmploymentRelationshipsPartitionParamsDto,
    @Body() dto: EmploymentPartitionWriteDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.writes.write(
      employmentActor(req),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      params.id,
      params.partition,
      dto,
    );
  }
}
