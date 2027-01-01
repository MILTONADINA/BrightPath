import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { StoredSchoolCapabilityGuard } from '../auth/role-grants/stored-school-capability.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ALUMNI_OUTCOMES_CAPABILITIES as CAP } from '../common/capabilities/alumni-outcomes.capabilities';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import { cohortListPage, metricListPage } from './alumni-outcome-lists.helper';
import {
  AlumniOutcomesActivationGuard,
  AlumniOutcomesOperation,
} from './alumni-outcomes-activation.guard';
import { resolveAlumniOutcomesContext } from './alumni-outcomes-scope.helper';
import { AlumniOutcomesChapterListQueryDto } from './dto/alumni-outcomes-geography.dto';
import {
  AlumniOutcomesCohortListPageDto,
  AlumniOutcomesMetricListPageDto,
} from './dto/alumni-outcomes-lists.dto';

/** The reads the metric and cohort screens pick from, so no id is typed. */
@ApiTags('Alumni Outcomes')
@ApiBearerAuth('supabase-jwt')
@Controller('alumni/outcomes')
@UseGuards(
  SupabaseGuard,
  AlumniOutcomesActivationGuard,
  StoredSchoolCapabilityGuard,
)
export class AlumniOutcomeListsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('metrics')
  @AlumniOutcomesOperation({
    row: 'BP-BLUEPRINT-0726-001',
    capability: CAP.METRIC_READ,
  })
  @ApiOperation({ summary: 'Metric definitions (keyset, <=100)' })
  @ProjectedResponse(AlumniOutcomesMetricListPageDto)
  metrics(
    @Query() query: AlumniOutcomesChapterListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = resolveAlumniOutcomesContext(req, query.organization_id);
    return metricListPage(this.prisma, ctx, query);
  }

  @Get('cohorts')
  @AlumniOutcomesOperation({
    row: 'BP-BLUEPRINT-0727-001',
    capability: CAP.COHORT_FREEZE,
  })
  @ApiOperation({ summary: 'Frozen cohorts (keyset, <=100)' })
  @ProjectedResponse(AlumniOutcomesCohortListPageDto)
  cohorts(
    @Query() query: AlumniOutcomesChapterListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = resolveAlumniOutcomesContext(req, query.organization_id);
    return cohortListPage(this.prisma, ctx, query);
  }
}
