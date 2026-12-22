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
import { ProjectedResponse } from '../../../common/validation/response-projection';
import { SupabaseGuard } from '../../../auth/supabase.guard';
import { requireActor } from '../../../departments/school-records/school-record-actor.helper';
import {
  SchoolRecordListQueryDto,
  SchoolRecordPageDto,
  SchoolRecordPublishDto,
  SchoolRecordVersionDto,
} from '../../../departments/school-records/school-record.dto';
import { MilestoneDefinitionDraftDto } from './milestone-definition.dto';
import { MilestoneDefinitionService } from './milestone-definition.service';

/** SR-002, SR-003: authority comes from the ports, never from a role name. */
@ApiTags('Institution')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'SCHOOL_RECORD.* refusal' })
@Controller('institution/pre-primary/milestone-definitions')
@UseGuards(SupabaseGuard)
export class MilestoneDefinitionController {
  constructor(private readonly definitions: MilestoneDefinitionService) {}

  @Post('versions')
  @ApiOperation({ summary: 'Draft a developmental milestone version' })
  @ProjectedResponse(SchoolRecordVersionDto, { created: true })
  draft(@Body() dto: MilestoneDefinitionDraftDto, @Req() req: Request) {
    return this.definitions.draft(requireActor(req), dto);
  }

  @Post('versions/:versionId/publication')
  @ApiOperation({ summary: 'Publish a developmental milestone version' })
  @ProjectedResponse(SchoolRecordVersionDto, { created: true })
  publish(
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Body() dto: SchoolRecordPublishDto,
    @Req() req: Request,
  ) {
    return this.definitions.publish(requireActor(req), versionId, dto);
  }

  @Get('versions')
  @ApiOperation({ summary: 'List milestone versions of a school' })
  @ProjectedResponse(SchoolRecordPageDto)
  list(@Query() query: SchoolRecordListQueryDto, @Req() req: Request) {
    return this.definitions.list(requireActor(req), query);
  }
}
