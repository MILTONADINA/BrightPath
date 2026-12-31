import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateCourseDraftVersionDto } from './dto/tertiary-course-draft.dto';
import { UniversityCourseDraftService } from './university-course-draft.service';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityTertiaryCourseDraftView } from './dto/university-tertiary-response.dto';

const COURSE_DRAFT_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
] as const;

/**
 * TertiaryCourseDraftController — FR-020 / BP-TERTIARY-COURSE-VERSION-001.
 * A course draft is a catalogue definition: it is not an offering, a
 * registration or an achievement, and it never publishes the catalogue (FR-021).
 */
@ApiTags('Tertiary Catalogue')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/course-drafts')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryCourseDraftController {
  constructor(private readonly service: UniversityCourseDraftService) {}

  @Post('versions')
  @Roles(...COURSE_DRAFT_ROLES)
  @AdmitsSchoolGrant('CURRICULUM_EDIT')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Create or supersede one immutable same-leaf course draft version (FR-020)',
  })
  @ApiResponse({
    status: 200,
    type: UniversityTertiaryCourseDraftView,
    description: 'Version applied or replayed',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({
    status: 409,
    description: 'Stale base, duplicate identity or reused intent',
  })
  @ApiResponse({
    status: 422,
    description:
      'Unknown or cross-school reference, prerequisite cycle, or missing load units',
  })
  createVersion(
    @Body() dto: CreateCourseDraftVersionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.createVersion(universityAuthorizationContext(req), dto);
  }
}
