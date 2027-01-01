import {
  Body,
  Controller,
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
import { AdmitsSchoolGrant } from '../../auth/role-grants/school-grant-door.helper';
import { RolesGuard } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { SchoolDutyFactorGuard } from '../../common/guards/school-duty-factor.guard';
import { ReplayedThrough } from '../../common/interceptors/idempotency.interceptor';
import { ProjectResponseOnto } from '../../common/validation/response-projection';
import { queueActor } from './actor';
import { MoveTranscriptRequestDto, TranscriptRequestMoveViewDto } from './dto';
import { TranscriptMoveGuard, transcriptMoveReplay } from './move.guard';
import { TranscriptRequestMoveService } from './move.service';
import { MOVE_CAPABILITY } from './steps';

/** J065 writer, apart from the read so each imports only what it uses. */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades/transcript-request-queue')
@UseGuards(SupabaseGuard, RolesGuard)
export class TranscriptRequestMoveController {
  constructor(private readonly mover: TranscriptRequestMoveService) {}

  @Post(':id/moves')
  @AdmitsSchoolGrant(MOVE_CAPABILITY)
  @UseGuards(SchoolDutyFactorGuard, TranscriptMoveGuard)
  @ReplayedThrough(transcriptMoveReplay)
  @ApiOperation({ summary: 'Move one request along its closed steps' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: TranscriptRequestMoveViewDto })
  @ProjectResponseOnto(TranscriptRequestMoveViewDto)
  move(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MoveTranscriptRequestDto,
    @Req() req: Request,
  ) {
    return this.mover.move(queueActor(req), id, dto);
  }
}
