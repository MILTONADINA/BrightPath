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
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { AcademicYearsService } from '../academic/academic-years.service';
import {
  AcademicYearCreateDto,
  AcademicYearCreateViewDto,
} from './dto/academic-year-create.dto';
import { AcademicSetupReadsService } from './academic-setup-reads.service';
import {
  AcademicSetupListQueryDto,
  AcademicYearPageDto,
} from './dto/academic-setup-reads.dto';
import { ProjectResponseOnto } from '../common/validation/response-projection';

@ApiTags('Academic versions')
@ApiBearerAuth('supabase-jwt')
@Controller('academic/calendar-years')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-ACADEMIC-CALENDAR-001')
export class AcademicYearCreateController {
  constructor(
    private readonly years: AcademicYearsService,
    private readonly reads: AcademicSetupReadsService,
  ) {}

  @Get()
  @ProjectResponseOnto(AcademicYearPageDto)
  @ApiOperation({
    summary:
      "The tenant's academic years, newest first, for its root school (max 100 per page)",
  })
  @ApiOkResponse({ type: AcademicYearPageDto })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Capability not granted' })
  @ApiResponse({
    status: 409,
    description: 'ACADEMIC_YEAR_GROUP_TENANT_UNSUPPORTED',
  })
  list(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: AcademicSetupListQueryDto,
  ) {
    return this.reads.years(
      {
        actorId: requestActorId(req),
        tenantId: requestTenantId(req),
        scope: requestRoleScope(req),
      },
      query,
    );
  }

  @Post()
  @ProjectResponseOnto(AcademicYearCreateViewDto)
  @ApiOperation({
    summary:
      'Create a standalone tenant academic year (idempotent by intent_id)',
  })
  @ApiResponse({ status: 201, type: AcademicYearCreateViewDto })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Capability not granted' })
  @ApiResponse({
    status: 409,
    description:
      'ACADEMIC_YEAR_GROUP_TENANT_UNSUPPORTED, ACADEMIC_YEAR_NAME_CONFLICT or ACADEMIC_VERSION_INTENT_REUSED',
  })
  create(
    @Req() req: SchoolCapabilityRequest,
    @Body() dto: AcademicYearCreateDto,
  ) {
    return this.years.createWithIntent(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      dto,
    );
  }
}
