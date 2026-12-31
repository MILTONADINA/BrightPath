import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  UniversityKeysetQueryDto,
  UniversityThesisPageDto,
} from './dto/university-thesis-list.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityThesisPageService } from './university-thesis-page.service';

export const THESIS_READ_CAPABILITY = 'university.research.thesis.read';

/**
 * Feature 77 FR-025. The route declares no role: the only door is the stored
 * school grant (feature 30 FR-072c), and the rows are those of its schools.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'No school grant' })
@Controller('university/dvc')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityThesisListController {
  constructor(private readonly theses: UniversityThesisPageService) {}

  @AdmitsSchoolGrant(THESIS_READ_CAPABILITY)
  @Get('thesis')
  @ApiOperation({ summary: 'Thesis submissions of the granted schools' })
  @ApiOkResponse({ type: UniversityThesisPageDto })
  @ProjectedResponse(UniversityThesisPageDto)
  list(
    @Req() req: RoleScopedRequest,
    @Query() query: UniversityKeysetQueryDto,
  ) {
    return this.theses.list(universityAuthorizationContext(req), query);
  }

  @AdmitsSchoolGrant(THESIS_READ_CAPABILITY)
  @Get('pending/thesis')
  @ApiOperation({ summary: 'Theses of the granted schools with no result' })
  @ApiOkResponse({ type: UniversityThesisPageDto })
  @ProjectedResponse(UniversityThesisPageDto)
  pending(
    @Req() req: RoleScopedRequest,
    @Query() query: UniversityKeysetQueryDto,
  ) {
    return this.theses.list(universityAuthorizationContext(req), query, true);
  }
}
