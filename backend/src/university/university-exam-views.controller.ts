import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityExamViewsService } from './university-exam-views.service';
import { RecordViewCachePolicyDto } from './dto/university-exam-view-cache.dto';
import { EXAM_ADMIN_ROLES } from './university-exams.roles';
import { RequiresExamCapability } from './university-exam-capability.guard';
import {
  UniversityExamViewCachePolicyView,
  UniversityExamViewManifestView,
} from './dto/university-exam-schedule-response.dto';

/** Cache windows are a profile decision: senior authority only (FR-021). */
const VIEW_POLICY_ROLES = [UserRole.VICE_CHANCELLOR, UserRole.DEAN] as const;

@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamViewsController {
  constructor(private readonly views: UniversityExamViewsService) {}

  @Post('view-cache-policies')
  @Roles(...VIEW_POLICY_ROLES)
  @RequiresExamCapability('EXAM_CONFIG_ADMINISTER')
  @ApiOperation({
    summary: 'Record a cache and exposure window for one exam view (FR-021)',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamViewCachePolicyView,
    description: 'Policy version recorded',
  })
  recordPolicy(
    @Body() dto: RecordViewCachePolicyDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.views.recordPolicy(universityAuthorizationContext(req), dto);
  }

  @Get('views/manifest')
  @Roles(...EXAM_ADMIN_ROLES)
  @ApiOperation({
    summary:
      'Cached-view manifest bound to principal and tenant, with expiries (FR-021)',
  })
  @ApiResponse({
    status: 200,
    type: UniversityExamViewManifestView,
    description: 'Manifest; ceremonies are connected-only',
  })
  manifest(@Req() req: RoleScopedRequest) {
    return this.views.manifest(universityAuthorizationContext(req));
  }
}
