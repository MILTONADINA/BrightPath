import {
  Controller,
  Get,
  NotFoundException,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  AnalyticsCapabilityGuard,
  CapabilityScopedRequest,
  RequiresCapability,
} from './analytics-capability.guard';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { capabilityAccessContext } from './analytics-capability-context.helper';
import { ParticipationIndicatorsQueryDto } from './dto/participation.dto';
import { ParticipationIndicatorPageView } from './dto/participation-response.dto';
import { ParticipationIndicatorsService } from './participation-indicators.service';

/**
 * FR-001 / FR-011: staff read indicators only for classes they are assigned to;
 * the service re-checks assignment, the leaf and the definition on every read.
 */
@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics/participation')
@UseGuards(SupabaseGuard, AnalyticsCapabilityGuard)
export class ParticipationIndicatorsController {
  constructor(
    private readonly indicators: ParticipationIndicatorsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('indicators')
  @RequiresCapability('analytics.participation.indicators.read')
  @ApiOperation({
    summary:
      'Read versioned participation indicator values with a completeness block (raw counts only)',
  })
  @ApiResponse({
    status: 200,
    type: ParticipationIndicatorPageView,
    description: 'Page of indicator values (<= 100 rows)',
  })
  @ApiResponse({ status: 403, description: 'Caller not scoped to the school' })
  @ApiResponse({ status: 404, description: 'Class not found or not assigned' })
  @ApiResponse({
    status: 409,
    description: 'Collection withdrawn or not configured',
  })
  async readIndicators(
    @Query() query: ParticipationIndicatorsQueryDto,
    @Req() req: CapabilityScopedRequest,
  ) {
    const context = capabilityAccessContext(req);
    const section = await this.prisma.class_sections.findFirst({
      where: { id: query.classId, tenant_id: context.tenantId },
      select: { classes: { select: { organization_id: true } } },
    });
    const organizationId = section?.classes?.organization_id;
    if (!organizationId) {
      throw new NotFoundException({ code: 'ANALYTICS.CLASS.NOT_FOUND' });
    }
    assertScopeCoversOrganization(
      context.organizationScope,
      organizationId,
      'that school',
    );
    return this.indicators.readClassIndicators(
      { tenantId: context.tenantId, organizationId },
      context.userId,
      {
        classId: query.classId,
        definitionId: query.definitionId,
        from: new Date(query.from),
        to: new Date(query.to),
        limit: query.limit ?? 50,
        cursor: query.cursor ?? null,
        requestedFields: query.fields
          ? query.fields.split(',').map((field) => field.trim())
          : undefined,
      },
      new Date(),
      req.user?.sessionId ?? null,
    );
  }
}
