import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ActingSchoolCapabilities } from '../auth/role-grants/acting-school-capability.helper';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { commParticipantOf } from './comm-participant.helper';
import { ReplayedToParticipant } from './comm-participant-replay';
import {
  CreateMessageReportDto,
  MessageReportResponseDto,
} from './dto/message-report.dto';
import { MessageReportService } from './message-report.service';

/**
 * features/feature-09 FR-016 (BP-COMMS-REPORT-001). Report intake and the reporter's
 * own read. FR-024.e: filing needs the caller able to message at the acting
 * school plus current participation in the reported conversation; no role label
 * grants it. The read is limited to the reporter.
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'COMM_CAPABILITY_NOT_GRANTED or not the actor’s own record',
})
@Controller('communication/message-reports')
@UseGuards(SupabaseGuard)
export class MessageReportController {
  constructor(
    private readonly reports: MessageReportService,
    private readonly school: ActingSchoolCapabilities,
  ) {}

  @Post()
  @ReplayedToParticipant()
  @ApiOperation({ summary: 'Report one message as a participant' })
  @ApiOkResponse({ type: MessageReportResponseDto })
  create(
    @Body() dto: CreateMessageReportDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<MessageReportResponseDto> {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return commParticipantOf(this.school, req).then((caller) =>
      this.reports.create(tenantId, actorId, dto, caller),
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Read the caller’s own message report' })
  @ApiOkResponse({ type: MessageReportResponseDto })
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<MessageReportResponseDto> {
    return this.reports.get(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      id,
    );
  }
}
