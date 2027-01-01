import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ReleaseOperation } from '../../common/decorators/release-operation.decorator';
import { ProjectedResponse } from '../../common/validation/response-projection';
import {
  CommDeskAudiencePageDto,
  CommDeskMessagePageDto,
  CommDeskMessageQueryDto,
  CommDeskPreviewDto,
  CommDeskPreviewQueryDto,
  CommDeskSchoolQueryDto,
  CommDeskSentPageDto,
} from './comm-dispatch-desk.dto';
import { CommDispatchDeskGuard } from './comm-dispatch-desk-access.helper';
import { CommDispatchDeskService } from './comm-dispatch-desk.service';

/** features/feature-09 FR-023: the send screen's lists and its preview. */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'COMM_CAPABILITY_NOT_GRANTED' })
@Controller('communication/dispatch-desk')
@UseGuards(SupabaseGuard, CommDispatchDeskGuard)
export class CommDispatchDeskController {
  constructor(private readonly desk: CommDispatchDeskService) {}

  @Get('audiences')
  @ReleaseOperation('communication.dispatch.desk.audience_list')
  @ProjectedResponse(CommDeskAudiencePageDto)
  @ApiOperation({ summary: 'List the published audiences that can be sent to' })
  @ApiOkResponse({ type: CommDeskAudiencePageDto })
  audiences(
    @Query() query: CommDeskSchoolQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommDeskAudiencePageDto> {
    return this.desk.audiences(req, query);
  }

  @Get('messages')
  @ReleaseOperation('communication.dispatch.desk.message_list')
  @ProjectedResponse(CommDeskMessagePageDto)
  @ApiOperation({ summary: "List one audience drafter's unsent messages" })
  @ApiOkResponse({ type: CommDeskMessagePageDto })
  messages(
    @Query() query: CommDeskMessageQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommDeskMessagePageDto> {
    return this.desk.messages(req, query);
  }

  @Get('preview')
  @ReleaseOperation('communication.dispatch.desk.preview')
  @ProjectedResponse(CommDeskPreviewDto)
  @ApiOperation({
    summary: 'Read who would not receive one message and why, before sending',
  })
  @ApiOkResponse({ type: CommDeskPreviewDto })
  preview(
    @Query() query: CommDeskPreviewQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommDeskPreviewDto> {
    return this.desk.preview(req, query);
  }

  @Get('sent')
  @ReleaseOperation('communication.dispatch.desk.sent_list')
  @ProjectedResponse(CommDeskSentPageDto)
  @ApiOperation({ summary: "List the school's sent messages with their state" })
  @ApiOkResponse({ type: CommDeskSentPageDto })
  sent(
    @Query() query: CommDeskSchoolQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommDeskSentPageDto> {
    return this.desk.sent(req, query);
  }
}
