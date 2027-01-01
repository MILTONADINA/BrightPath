import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AdmitsSchoolGrant } from '../../auth/role-grants/school-grant-door.helper';
import { RolesGuard } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { SchoolDutyFactorGuard } from '../../common/guards/school-duty-factor.guard';
import { ProjectResponseOnto } from '../../common/validation/response-projection';
import { queueActor } from './actor';
import { TranscriptQueuePageDto, TranscriptQueueQueryDto } from './dto';
import { TranscriptRequestQueueService } from './queue.service';
import { READ_CAPABILITY } from './steps';

/** J065: admitted by the stored school grant only; no role label declares one. */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades/transcript-request-queue')
@UseGuards(SupabaseGuard, RolesGuard)
export class TranscriptRequestQueueController {
  constructor(private readonly service: TranscriptRequestQueueService) {}

  @Get()
  @AdmitsSchoolGrant(READ_CAPABILITY)
  @UseGuards(SchoolDutyFactorGuard)
  @ApiOperation({ summary: "The school's transcript requests" })
  @ApiOkResponse({ type: TranscriptQueuePageDto })
  @ProjectResponseOnto(TranscriptQueuePageDto)
  list(@Query() query: TranscriptQueueQueryDto, @Req() req: Request) {
    return this.service.queue(queueActor(req), query.limit, query.cursor);
  }
}
