import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import {
  IssueTranscriptCopyDto,
  TranscriptContentDto,
  TranscriptCopyDto,
} from './dto/tertiary-transcript.dto';
import {
  TertiaryTranscriptService,
  TRANSCRIPT_CAPABILITY,
} from './tertiary-transcript.service';
import { transcriptCopyReplayView } from './tertiary-transcript-replay.helper';
import { universityAuthorizationContext } from './university-authorization-context.helper';

/** J073 FR-030: the course transcript and its numbered copies. */
@ApiTags('Tertiary Transcripts')
@ApiBearerAuth('supabase-jwt')
@Controller('university/transcripts')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryTranscriptController {
  constructor(private readonly service: TertiaryTranscriptService) {}

  @Get('own')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'A learner reads their own course transcript' })
  @ApiOkResponse({ type: TranscriptContentDto })
  @ApiResponse({ status: 404, description: 'No record names this account' })
  own(@Req() req: RoleScopedRequest) {
    return this.service.own(universityAuthorizationContext(req));
  }

  @Get('copies/:copyId')
  @AdmitsSchoolGrant(TRANSCRIPT_CAPABILITY)
  @ApiOperation({ summary: 'Read one numbered transcript copy' })
  @ApiOkResponse({ type: TranscriptCopyDto })
  copy(
    @Param('copyId', ParseUUIDPipe) copyId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.readCopy(universityAuthorizationContext(req), copyId);
  }

  @Get(':studentId')
  @AdmitsSchoolGrant(TRANSCRIPT_CAPABILITY)
  @ApiOperation({ summary: "Read a learner's course transcript" })
  @ApiOkResponse({ type: TranscriptContentDto })
  read(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.read(universityAuthorizationContext(req), studentId);
  }

  @Post(':studentId/copies')
  @AdmitsSchoolGrant(TRANSCRIPT_CAPABILITY)
  @ReplayedThrough(transcriptCopyReplayView)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Issue a numbered, unchanging transcript copy' })
  @ApiOkResponse({ type: TranscriptCopyDto })
  @ApiResponse({ status: 409, description: 'Intent reused or concurrent' })
  @ApiResponse({ status: 422, description: 'No published grade yet' })
  issue(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() dto: IssueTranscriptCopyDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.issue(
      universityAuthorizationContext(req),
      studentId,
      dto.intent_id,
    );
  }
}
