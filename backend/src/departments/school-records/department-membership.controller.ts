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
import type { Request } from 'express';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { DepartmentMembershipDraftDto } from './department-membership.dto';
import { DepartmentMembershipService } from './department-membership.service';
import { requireActor } from './school-record-actor.helper';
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
@Controller('staffing/department-memberships')
@UseGuards(SupabaseGuard)
export class DepartmentMembershipController {
  constructor(private readonly memberships: DepartmentMembershipService) {}

  @Post('versions')
  @ApiOperation({ summary: 'Draft a department membership version' })
  @ProjectedResponse(SchoolRecordVersionDto, { created: true })
  draft(@Body() dto: DepartmentMembershipDraftDto, @Req() req: Request) {
    return this.memberships.draft(requireActor(req), dto);
  }

  @Post('versions/:versionId/publication')
  @ApiOperation({ summary: 'Publish a department membership version' })
  @ProjectedResponse(SchoolRecordVersionDto, { created: true })
  publish(
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Body() dto: SchoolRecordPublishDto,
    @Req() req: Request,
  ) {
    return this.memberships.publish(requireActor(req), versionId, dto);
  }

  @Get('versions')
  @ApiOperation({ summary: 'List department membership versions of a school' })
  @ProjectedResponse(SchoolRecordPageDto)
  list(@Query() query: SchoolRecordListQueryDto, @Req() req: Request) {
    return this.memberships.list(requireActor(req), query);
  }
}
