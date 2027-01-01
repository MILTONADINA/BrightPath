import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from './auth/role-grants/school-capability.guard';
import { SupabaseGuard } from './auth/supabase.guard';
import {
  requestGrantPrincipalId,
  requestRoleScope,
} from './common/request-identity';
import { requireTenantId } from './common/require-tenant-id';
import { SkipIdempotency } from './common/skip-idempotency.decorator';
import { ProjectedResponse } from './common/validation/response-projection';
import {
  GradeLevelSchoolPageDto,
  GradeLevelSchoolsQueryDto,
  GradeLevelSetupCreateDto,
} from './academic/dto/grade-level-setup.dto';
import { createGradeLevelOnGrant } from './academic/grade-level-create-intent.helper';
import { gradeLevelSchoolPage } from './academic/grade-level-schools.helper';
import { PrismaService } from './prisma/prisma.service';

/** Feature 30 AS-GL4: the Grade Levels screen's grant-only set-up routes. */
@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@Controller('academic')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-ACADEMIC-LEVEL-001')
export class AcademicGradeLevelSetupController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('grade-level-schools')
  @ApiOperation({ summary: 'Schools whose grade levels the caller sets up' })
  @ProjectedResponse(GradeLevelSchoolPageDto)
  schools(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: GradeLevelSchoolsQueryDto,
  ) {
    return gradeLevelSchoolPage(
      this.prisma,
      requireTenantId(req.user?.tenant_id),
      requestRoleScope(req).organizationIds,
      query.limit,
      query.after,
    );
  }

  // The stored intent is written with the row, so no response is cached outside
  // the handler: every repeat passes the live grant read again.
  @Post('grade-levels')
  @SkipIdempotency()
  @ApiOperation({ summary: 'Create a grade level (idempotent by intent_id)' })
  @ApiResponse({ status: 201, description: 'Grade level created' })
  @ApiResponse({ status: 409, description: 'Intent reused or code taken' })
  create(
    @Req() req: SchoolCapabilityRequest,
    @Body() data: GradeLevelSetupCreateDto,
  ) {
    return createGradeLevelOnGrant(
      this.prisma,
      requestGrantPrincipalId(req),
      requireTenantId(req.user?.tenant_id),
      data,
    );
  }
}
