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
import { requireActor } from '../../departments/school-records/school-record-actor.helper';
import {
  SchoolRecordListQueryDto,
  SchoolRecordPageDto,
  SchoolRecordPublishDto,
  SchoolRecordVersionDto,
} from '../../departments/school-records/school-record.dto';
import { SubjectAssignmentDraftDto } from './subject-assignment.dto';
import { SubjectAssignmentService } from './subject-assignment.service';

/** SR-002, SR-003: authority comes from the ports, never from a role name. */
@ApiTags('HOD')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'SCHOOL_RECORD.* refusal' })
@Controller('staffing/subject-assignments')
@UseGuards(SupabaseGuard)
export class SubjectAssignmentController {
  constructor(private readonly assignments: SubjectAssignmentService) {}

  @Post('versions')
  @ApiOperation({ summary: 'Draft a staff subject assignment version' })
  @ProjectedResponse(SchoolRecordVersionDto, { created: true })
  draft(@Body() dto: SubjectAssignmentDraftDto, @Req() req: Request) {
    return this.assignments.draft(requireActor(req), dto);
  }

  @Post('versions/:versionId/publication')
  @ApiOperation({ summary: 'Publish a staff subject assignment version' })
  @ProjectedResponse(SchoolRecordVersionDto, { created: true })
  publish(
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Body() dto: SchoolRecordPublishDto,
    @Req() req: Request,
  ) {
    return this.assignments.publish(requireActor(req), versionId, dto);
  }

  @Get('versions')
  @ApiOperation({ summary: 'List subject assignment versions of a school' })
  @ProjectedResponse(SchoolRecordPageDto)
  list(@Query() query: SchoolRecordListQueryDto, @Req() req: Request) {
    return this.assignments.list(requireActor(req), query);
  }
}
