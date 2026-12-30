import {
  Body,
  Controller,
  Get,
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
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { DepartmentMembershipDraftDto } from './department-membership.dto';
import { DepartmentMembershipService } from './department-membership.service';
import {
  requireActor,
  requireDrafter,
  requireReader,
  type ActorRequest,
} from './school-record-actor.helper';
import {
  SchoolRecordListQueryDto,
  SchoolRecordPageDto,
  SchoolRecordPublishDto,
  SchoolRecordVersionDto,
} from './school-record.dto';

/** SR-002, SR-003: authority comes from the ports, never from a role name. */
@ApiTags('Departments')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'SCHOOL_RECORD.* refusal' })
@Controller('staffing/schools/:organizationId/department-memberships')
@UseGuards(SupabaseGuard)
export class DepartmentMembershipController {
  constructor(private readonly memberships: DepartmentMembershipService) {}

  @Post('versions')
  @ApiOperation({ summary: 'Draft a department membership version' })
  @ProjectedResponse(SchoolRecordVersionDto, { created: true })
  draft(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: DepartmentMembershipDraftDto,
    @Req() req: ActorRequest,
  ) {
    return this.memberships.draft(requireDrafter(req), {
      ...dto,
      school_id: organizationId,
    });
  }

  @Post('versions/:versionId/publication')
  @ApiOperation({ summary: 'Publish a department membership version' })
  @ProjectedResponse(SchoolRecordVersionDto, { created: true })
  publish(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Body() dto: SchoolRecordPublishDto,
    @Req() req: ActorRequest,
  ) {
    return this.memberships.publish(requireActor(req), versionId, {
      school_id: organizationId,
      intent_id: dto.intent_id,
    });
  }

  @Get('versions')
  @ApiOperation({ summary: 'List department membership versions of a school' })
  @ProjectedResponse(SchoolRecordPageDto)
  list(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query() query: SchoolRecordListQueryDto,
    @Req() req: ActorRequest,
  ) {
    return this.memberships.list(requireReader(req), {
      ...query,
      school_id: organizationId,
    });
  }
}
