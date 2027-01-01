import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { SchoolDutyFactorGuard } from '../../common/guards/school-duty-factor.guard';
import { ProjectResponseOnto } from '../../common/validation/response-projection';
import { queueActor } from '../../grades/request-queue/actor';
import {
  CustomReportFieldPageDto,
  CustomReportPageDto,
  CustomReportPageQueryDto,
} from './dto';
import { CustomReportReaderGuard } from './reader.guard';
import { CustomReportReadService } from './read.service';

@ApiTags('Reports')
@ApiBearerAuth('supabase-jwt')
@Controller('school-custom-reports')
@UseGuards(SupabaseGuard, SchoolDutyFactorGuard, CustomReportReaderGuard)
export class CustomReportReadController {
  constructor(private readonly service: CustomReportReadService) {}

  @Get('fields')
  @ApiOperation({ summary: 'The report fields the reader may choose' })
  @ApiOkResponse({ type: CustomReportFieldPageDto })
  @ProjectResponseOnto(CustomReportFieldPageDto)
  fields(@Req() req: Request) {
    return this.service.fields(queueActor(req));
  }

  @Get()
  @ApiOperation({ summary: "The reader's own saved reports at this school" })
  @ApiOkResponse({ type: CustomReportPageDto })
  @ProjectResponseOnto(CustomReportPageDto)
  list(@Query() query: CustomReportPageQueryDto, @Req() req: Request) {
    return this.service.list(queueActor(req), query.limit, query.cursor);
  }
}
