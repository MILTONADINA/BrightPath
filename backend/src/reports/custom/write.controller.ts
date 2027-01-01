import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { SchoolDutyFactorGuard } from '../../common/guards/school-duty-factor.guard';
import { ReplayedThrough } from '../../common/interceptors/idempotency.interceptor';
import { ProjectResponseOnto } from '../../common/validation/response-projection';
import { queueActor } from '../../grades/request-queue/actor';
import {
  CustomReportPageQueryDto,
  CustomReportRunDto,
  CustomReportViewDto,
  SaveCustomReportDto,
} from './dto';
import {
  CustomReportReaderGuard,
  customReportSaveReplay,
} from './reader.guard';
import { CustomReportWriteService } from './write.service';

@ApiTags('Reports')
@ApiBearerAuth('supabase-jwt')
@Controller('school-custom-reports')
@UseGuards(SupabaseGuard, SchoolDutyFactorGuard, CustomReportReaderGuard)
export class CustomReportWriteController {
  constructor(private readonly service: CustomReportWriteService) {}

  @Post()
  @ReplayedThrough(customReportSaveReplay)
  @ApiOperation({ summary: 'Save a report of closed-catalogue fields' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse({ type: CustomReportViewDto })
  @ProjectResponseOnto(CustomReportViewDto)
  save(
    @Body() dto: SaveCustomReportDto,
    @Headers('idempotency-key') key: string | undefined,
    @Req() req: Request,
  ) {
    if (!key)
      throw Object.assign(
        new BadRequestException('An Idempotency-Key header is required.'),
        { provenNoEffect: true },
      );
    return this.service.save(queueActor(req), dto);
  }

  @Post(':id/runs')
  @ApiOperation({ summary: 'Run one saved report and record the run' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: CustomReportRunDto })
  @ProjectResponseOnto(CustomReportRunDto)
  run(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() page: CustomReportPageQueryDto,
    @Req() req: Request,
  ) {
    return this.service.run(queueActor(req), id, page.limit, page.cursor);
  }
}
