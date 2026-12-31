import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { ProjectedResponse } from '../common/validation/response-projection';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateOfferingSectionMappingDto,
  MappingChoicePageView,
  MappingPageQueryDto,
  EndOfferingSectionMappingDto,
  OfferingSectionMappingPageView,
  OfferingSectionMappingView,
} from './dto/tertiary-offering-section-mapping.dto';
import {
  offeringChoices,
  sectionChoices,
} from './university-offering-section-mapping-choices.helper';
import { UniversityOfferingSectionMappingService } from './university-offering-section-mapping.service';

const actorOf = (req: RoleScopedRequest) => ({
  tenantId: requestTenantId(req),
  userId: requestGrantPrincipalId(req),
});

/**
 * Feature 89 FR-021: which class section a course offering is taught in. No
 * route declares a role, so RolesGuard admits only through its school-grant
 * door: a stored named grant at the school, never in a support session.
 */
@ApiTags('Tertiary Offerings')
@ApiBearerAuth('supabase-jwt')
@ApiResponse({ status: 401, description: 'Unauthorized' })
@ApiResponse({ status: 403, description: 'No named grant, or support session' })
@ApiResponse({ status: 404, description: 'Not found in this school' })
@Controller('tertiary/offering-section-mappings/schools/:organizationId')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryOfferingSectionMappingController {
  constructor(
    private readonly service: UniversityOfferingSectionMappingService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @AdmitsSchoolGrant('academic.timetable.manage')
  @ApiOperation({
    summary: 'List the mappings in force of one school (FR-021)',
  })
  @ProjectedResponse(OfferingSectionMappingPageView)
  list(
    @Param('organizationId', ParseUUIDPipe) org: string,
    @Query() query: MappingPageQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.list(actorOf(req).tenantId, org, query);
  }

  @Get('offerings')
  @AdmitsSchoolGrant('academic.timetable.manage')
  @ApiOperation({ summary: 'List the offerings that can be mapped (FR-021)' })
  @ProjectedResponse(MappingChoicePageView)
  offerings(
    @Param('organizationId', ParseUUIDPipe) org: string,
    @Query() query: MappingPageQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return offeringChoices(this.prisma, actorOf(req).tenantId, org, query);
  }

  @Get('class-sections')
  @AdmitsSchoolGrant('academic.timetable.manage')
  @ApiOperation({
    summary: 'List the class sections that can be mapped (FR-021)',
  })
  @ProjectedResponse(MappingChoicePageView)
  classSections(
    @Param('organizationId', ParseUUIDPipe) org: string,
    @Query() query: MappingPageQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return sectionChoices(this.prisma, actorOf(req).tenantId, org, query);
  }

  @Post()
  @AdmitsSchoolGrant('academic.timetable.manage')
  @ApiOperation({
    summary: 'Map an offering to a class section (FR-021)',
  })
  @ProjectedResponse(OfferingSectionMappingView, { created: true })
  @ApiResponse({ status: 409, description: 'Already mapped or reused intent' })
  create(
    @Param('organizationId', ParseUUIDPipe) org: string,
    @Body() dto: CreateOfferingSectionMappingDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.create(actorOf(req), org, dto);
  }

  @Post(':id/end')
  @AdmitsSchoolGrant('academic.timetable.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'End a mapping; a repeat answers it (FR-021)' })
  @ProjectedResponse(OfferingSectionMappingView)
  end(
    @Param('organizationId', ParseUUIDPipe) org: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EndOfferingSectionMappingDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.end(actorOf(req), org, id, dto);
  }
}
