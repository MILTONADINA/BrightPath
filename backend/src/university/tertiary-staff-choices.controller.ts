import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  DraftChoicesQueryDto,
  OfferingChoicesQueryDto,
  StaffChoicePageDto,
  StaffChoicesQueryDto,
} from './dto/tertiary-staff-choices.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityStaffChoicesService } from './university-staff-choices.service';

/**
 * Feature 88: lists for the catalogue and offering screens, so nobody types a
 * key. No role label is declared: only the stored school grant of the act the
 * list serves admits.
 */
@ApiTags('Tertiary Catalogue')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/staff-choices')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryStaffChoicesController {
  constructor(private readonly choices: UniversityStaffChoicesService) {}

  @Get('drafts')
  @AdmitsSchoolGrant('CURRICULUM_EDIT')
  @ApiOperation({ summary: 'List what a course or programme draft can name' })
  @ApiOkResponse({ type: StaffChoicePageDto })
  @ProjectResponseOnto(StaffChoicePageDto)
  drafts(@Query() query: DraftChoicesQueryDto, @Req() req: RoleScopedRequest) {
    return this.choices.drafts(universityAuthorizationContext(req), query);
  }

  @Get('catalogue-items')
  @AdmitsSchoolGrant('tertiary.programme.publish')
  @ApiOperation({ summary: 'List the drafts a catalogue publication can name' })
  @ApiOkResponse({ type: StaffChoicePageDto })
  @ProjectResponseOnto(StaffChoicePageDto)
  catalogueItems(
    @Query() query: StaffChoicesQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.choices.publishable(universityAuthorizationContext(req), query);
  }

  @Get('offerings')
  @AdmitsSchoolGrant('TERTIARY_OFFERING_CREATE')
  @ApiOperation({ summary: 'List what an offering publication can name' })
  @ApiOkResponse({ type: StaffChoicePageDto })
  @ProjectResponseOnto(StaffChoicePageDto)
  offerings(
    @Query() query: OfferingChoicesQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.choices.offering(universityAuthorizationContext(req), query);
  }
}
