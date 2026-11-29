import {
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  AnalyticsCapabilityGuard,
  CapabilityScopedRequest,
  RequiresCapability,
} from './analytics-capability.guard';
import {
  capabilityAccessContext,
  scopeOf,
} from './analytics-capability-context.helper';
import { assertCapabilityStudentAccess } from './analytics-capability-student.helper';
import { RecognitionAudienceQueryDto } from './dto/recognition-audience.dto';
import { RecognitionAudienceService } from './recognition-audience.service';
import { RecognitionAudiencePageView } from './dto/recognition-response.dto';

/**
 * FR-011 / FR-010 / US-63.3: the audience-filtered recognition list.
 *
 * A learner sees only their own recognition (students.profile_id is the
 * caller and holds recognition.audience.read_own). Staff see a learner only
 * under recognition.audience.read (school leaf) or read_assigned (also needs a
 * current class assignment). A learner-only caller asking about
 * another learner gets 404 and nothing is read. Parents are not admitted:
 * guardian linking is P3 (features/feature-63 line 82).
 */
@ApiTags('Recognition')
@ApiBearerAuth('supabase-jwt')
@Controller('recognition')
@UseGuards(SupabaseGuard, AnalyticsCapabilityGuard)
export class RecognitionAudienceController {
  constructor(
    private readonly audience: RecognitionAudienceService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('students/:studentId')
  @RequiresCapability(
    'recognition.audience.read',
    'recognition.audience.read_assigned',
    'recognition.audience.read_own',
  )
  @ApiOperation({
    summary: 'List recognition visible to the learner or authorized staff',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: RecognitionAudiencePageView,
    description: 'Audience-filtered awards; withdrawn audiences excluded',
  })
  @ApiResponse({
    status: 403,
    description: 'Staff not assigned to the learner',
  })
  @ApiResponse({ status: 404, description: 'Learner not visible to caller' })
  async listStudentAwards(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: RecognitionAudienceQueryDto,
    @Req() req: CapabilityScopedRequest,
  ) {
    const context = capabilityAccessContext(req);
    const own = await this.prisma.students.findFirst({
      where: {
        id: studentId,
        tenant_id: context.tenantId,
        profile_id: context.userId,
        deleted_at: null,
      },
      select: { organization_id: true },
    });
    let organizationId: string;
    const staffScope = context.grants['recognition.audience.read']
      ? scopeOf(context, 'recognition.audience.read')
      : scopeOf(context, 'recognition.audience.read_assigned');
    const staffCapable =
      !!context.grants['recognition.audience.read'] ||
      !!context.grants['recognition.audience.read_assigned'];
    if (own && context.grants['recognition.audience.read_own']) {
      assertScopeCoversOrganization(
        scopeOf(context, 'recognition.audience.read_own'),
        own.organization_id,
        'that school',
      );
      organizationId = own.organization_id;
    } else {
      if (!staffCapable) {
        throw new NotFoundException({ code: 'RECOGNITION.STUDENT.NOT_FOUND' });
      }
      const student = await assertCapabilityStudentAccess(this.prisma, {
        tenantId: context.tenantId,
        userId: context.userId,
        studentId,
        scope: staffScope,
        assignmentBound: !context.grants['recognition.audience.read'],
      });
      organizationId = student.organization_id;
    }
    return this.audience.listStudentAwards(
      { tenantId: context.tenantId, organizationId },
      studentId,
      query.limit ?? 25,
      query.after,
    );
  }
}
