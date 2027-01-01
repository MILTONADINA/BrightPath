import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { requireTenantId } from '../common/require-tenant-id';
import {
  ConsentClassCheckService,
  type ConsentCheckScope,
} from './consent-class-check.service';
import {
  ConsentClassCheckDto,
  ConsentClassCheckPageDto,
  ConsentClassPageDto,
  ConsentClassPickerQueryDto,
  ConsentPurposeListDto,
} from './dto/consent-class-check.dto';

const CAPABILITY = 'consent.class_status.read';

/** The grant door already refused a school outside the held ones. */
const scopeOf = (
  req: RoleScopedRequest,
  schoolId: string,
): ConsentCheckScope => ({
  tenantId: requireTenantId(req.user?.tenant_id),
  schoolId,
});

/**
 * Feature 83 FR-020. No role is declared, so the role door refuses everyone and
 * only the stored named grant (with a second factor) admits.
 */
@ApiTags('Consents')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({ description: 'School or class not found' })
@Controller('consents/schools/:schoolId/class-check')
@UseGuards(SupabaseGuard, RolesGuard)
export class ConsentClassCheckController {
  constructor(private readonly service: ConsentClassCheckService) {}

  @Get('classes')
  @AdmitsSchoolGrant(CAPABILITY)
  @ApiOperation({ summary: 'Classes of the school, to choose from' })
  @ProjectedResponse(ConsentClassPageDto)
  classes(
    @Req() req: RoleScopedRequest,
    @Param('schoolId', ParseUUIDPipe) schoolId: string,
    @Query() query: ConsentClassPickerQueryDto,
  ) {
    return this.service.classes(scopeOf(req, schoolId), query.cursor);
  }

  @Get('purposes')
  @AdmitsSchoolGrant(CAPABILITY)
  @ApiOperation({ summary: 'Consent purposes recorded at the school' })
  @ProjectedResponse(ConsentPurposeListDto)
  purposes(
    @Req() req: RoleScopedRequest,
    @Param('schoolId', ParseUUIDPipe) schoolId: string,
  ) {
    return this.service.purposes(scopeOf(req, schoolId));
  }

  @Post()
  @HttpCode(200)
  @AdmitsSchoolGrant(CAPABILITY)
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Yes or no per learner and purpose for one class (writes nothing)',
  })
  @ProjectedResponse(ConsentClassCheckPageDto)
  check(
    @Req() req: RoleScopedRequest,
    @Param('schoolId', ParseUUIDPipe) schoolId: string,
    @Body() dto: ConsentClassCheckDto,
  ) {
    return this.service.check(scopeOf(req, schoolId), dto);
  }
}
