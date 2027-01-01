import {
  Body,
  Controller,
  Get,
  HttpCode,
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
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ReleaseOperation } from '../../common/decorators/release-operation.decorator';
import {
  commExportActor,
  commExportReplayView,
  CommMessageExportGuard,
} from './comm-message-export-authority.helper';
import { ReplayedThrough } from '../../common/interceptors/idempotency.interceptor';
import { CommMessageExportApprovalService } from './comm-message-export-approval.service';
import { CommMessageExportContentService } from './comm-message-export-content.service';
import {
  ApproveCommExportDto,
  CommExportAudiencePageDto,
  CommExportContentDto,
  CommExportDto,
  CommExportPageDto,
  CommExportSchoolQueryDto,
  RequestCommExportDto,
} from './comm-message-export.dto';
import { CommMessageExportService } from './comm-message-export.service';

/** features/feature-52 FR-004: message exports, two people, no stored file. */
@ApiTags('Communication message exports')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Export grant not held' })
@Controller('communication/message-exports')
@UseGuards(SupabaseGuard, CommMessageExportGuard)
@Throttle({ medium: { limit: 20, ttl: 60_000 } })
export class CommMessageExportController {
  constructor(
    private readonly exports: CommMessageExportService,
    private readonly content: CommMessageExportContentService,
    private readonly approvals: CommMessageExportApprovalService,
  ) {}

  @Get('audiences')
  @ReleaseOperation('communication.message_export.audience_list')
  @ApiOperation({ summary: 'The conversations an export can be asked for' })
  @ApiOkResponse({ type: CommExportAudiencePageDto })
  audiences(
    @Req() req: AuthenticatedRequest,
    @Query() query: CommExportSchoolQueryDto,
  ) {
    return this.exports.audiences(commExportActor(req), query);
  }

  @Get()
  @ReleaseOperation('communication.message_export.list')
  @ApiOperation({ summary: "The school's message export requests" })
  @ApiOkResponse({ type: CommExportPageDto })
  list(
    @Req() req: AuthenticatedRequest,
    @Query() query: CommExportSchoolQueryDto,
  ) {
    return this.exports.list(commExportActor(req), query);
  }

  @Post()
  @ReleaseOperation('communication.message_export.request')
  @ApiOperation({ summary: 'Ask for a message export, with a reason' })
  @ApiOkResponse({ type: CommExportDto })
  @HttpCode(200)
  @ReplayedThrough(commExportReplayView)
  request(@Req() req: AuthenticatedRequest, @Body() dto: RequestCommExportDto) {
    return this.exports.request(commExportActor(req), dto);
  }

  @Post(':id/approve')
  @ReleaseOperation('communication.message_export.approve')
  @ApiOperation({ summary: "Approve another person's export request" })
  @ApiOkResponse({ type: CommExportDto })
  @HttpCode(200)
  @ReplayedThrough(commExportReplayView)
  approve(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApproveCommExportDto,
  ) {
    return this.approvals.approve(commExportActor(req), id, dto);
  }

  @Get(':id/content')
  @ReleaseOperation('communication.message_export.content_read')
  @ApiOperation({ summary: 'Read an approved export (requester only)' })
  @ApiOkResponse({ type: CommExportContentDto })
  read(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: CommExportSchoolQueryDto,
  ) {
    return this.content.read(
      commExportActor(req),
      id,
      query.organization_id,
      query.cursor,
    );
  }
}
