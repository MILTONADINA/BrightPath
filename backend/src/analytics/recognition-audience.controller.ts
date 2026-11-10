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
import { LEARNER_ROLES } from '../auth/role-sets';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  analyticsAccessContext,
  assertAnalyticsStudentAccess,
  type AnalyticsAccessContext,
} from './analytics-access-scope.helper';
import { RecognitionAudienceQueryDto } from './dto/recognition-audience.dto';
import { RecognitionAudienceService } from './recognition-audience.service';

/** Staff who may read a learner's audience view; learners read their own. */
const AUDIENCE_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
  UserRole.STUDENT,
] as const;

function hasStaffRole(context: AnalyticsAccessContext): boolean {
  return context.authorizedRoleRows.some((row) => !LEARNER_ROLES.has(row.role));
}

/**
 * FR-011 / FR-010 / US-63.3: the audience-filtered recognition list.
 *
 * A learner sees only their own recognition (students.profile_id is the
 * caller). Staff see a learner only when assertAnalyticsStudentAccess covers
 * that learner's school and assignment. A learner-only caller asking about
 * another learner gets 404 and nothing is read. Parents are not admitted:
 * guardian linking is P3 (features/feature-63 line 82).
 */
@ApiTags('Recognition')
@ApiBearerAuth('supabase-jwt')
@Controller('recognition')
@UseGuards(SupabaseGuard, RolesGuard)
export class RecognitionAudienceController {
  constructor(
    private readonly audience: RecognitionAudienceService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('students/:studentId')
  @Roles(...AUDIENCE_ROLES)
  @ApiOperation({
    summary: 'List recognition visible to the learner or authorized staff',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiResponse({
    status: 200,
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
    @Req() req: RoleScopedRequest,
  ) {
    const context = analyticsAccessContext(req);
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
    if (own) {
      organizationId = own.organization_id;
    } else {
      if (!hasStaffRole(context)) {
        throw new NotFoundException({ code: 'RECOGNITION.STUDENT.NOT_FOUND' });
      }
      const student = await assertAnalyticsStudentAccess(
        this.prisma,
        context,
        studentId,
      );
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
