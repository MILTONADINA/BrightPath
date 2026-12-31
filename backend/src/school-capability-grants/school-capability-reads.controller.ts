import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApproverPathSchoolGuard } from '../approver-grants/approver-path-school.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  CapabilityCataloguePageDto,
  CapabilityGranteePageDto,
  CapabilityGranteesQueryDto,
  CapabilityListQueryDto,
  NamedCapabilityGrantPageDto,
  NamedCapabilityGrantsQueryDto,
} from './dto/school-capability-reads.dto';
import { SchoolCapabilityReadsService } from './school-capability-reads.service';

/**
 * The lists of the screen where a school administrator grants and withdraws
 * named capabilities (feature 30 FR-095 to FR-097). A release runtime refuses
 * all three until a signed manifest for the school in the path lists them.
 */
@ApiTags('Access - School capability grants')
@ApiBearerAuth('supabase-jwt')
@Controller('access/schools/:organizationId/capabilities')
@UseGuards(SupabaseGuard, ApproverPathSchoolGuard)
export class SchoolCapabilityReadsController {
  constructor(private readonly reads: SchoolCapabilityReadsService) {}

  @Get('catalogue')
  @ApiOperation({ summary: 'The capabilities a school may grant, in words' })
  @ProjectedResponse(CapabilityCataloguePageDto)
  catalogue(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query() query: CapabilityListQueryDto,
  ) {
    return this.reads.catalogue(req, organizationId, query);
  }

  @Get('grants')
  @ApiOperation({ summary: "The school's named capability grants" })
  @ProjectedResponse(NamedCapabilityGrantPageDto)
  grants(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query() query: NamedCapabilityGrantsQueryDto,
  ) {
    return this.reads.grants(req, organizationId, query);
  }

  @Get('people')
  @ApiOperation({ summary: 'The staff of the school a capability may go to' })
  @ProjectedResponse(CapabilityGranteePageDto)
  people(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query() query: CapabilityGranteesQueryDto,
  ) {
    return this.reads.people(req, organizationId, query);
  }
}
