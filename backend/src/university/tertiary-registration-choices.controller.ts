import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import {
  RegistrationChoicesDto,
  RegistrationChoicesQueryDto,
} from './dto/tertiary-registration-choices.dto';
import { TertiaryRegistrationChoicesService } from './tertiary-registration-choices.service';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { REGISTRATION_SUBMIT_CAPABILITY } from './university-registration-grant.helper';

@ApiTags('Tertiary Registration')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/registration-choices')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryRegistrationChoicesController {
  constructor(private readonly service: TertiaryRegistrationChoicesService) {}

  @Get()
  @AdmitsSchoolGrant(REGISTRATION_SUBMIT_CAPABILITY)
  @ApiOperation({ summary: 'Learners, years or offerings to register from' })
  @ApiOkResponse({ type: RegistrationChoicesDto })
  list(
    @Query() query: RegistrationChoicesQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.list(universityAuthorizationContext(req), query);
  }
}
