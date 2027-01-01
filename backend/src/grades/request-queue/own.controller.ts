import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ProjectResponseOnto } from '../../common/validation/response-projection';
import { queueActor } from './actor';
import { TranscriptQueuePageDto, TranscriptQueueQueryDto } from './dto';
import { TranscriptRequestQueueService } from './queue.service';

/** J065: a requester sees the requests they filed, and no one else's. */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades/my-transcript-requests')
@UseGuards(SupabaseGuard)
export class OwnTranscriptRequestsController {
  constructor(private readonly service: TranscriptRequestQueueService) {}

  @Get()
  @ApiOperation({
    summary: 'The transcript requests the signed-in person filed',
  })
  @ApiOkResponse({ type: TranscriptQueuePageDto })
  @ProjectResponseOnto(TranscriptQueuePageDto)
  list(@Query() query: TranscriptQueueQueryDto, @Req() req: Request) {
    return this.service.mine(queueActor(req), query.limit, query.cursor);
  }
}
