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
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import {
  CreateMessageReportDto,
  MessageReportResponseDto,
} from './dto/message-report.dto';
import { MessageReportService } from './message-report.service';

/**
 * features/feature-09 FR-016 (BP-COMMS-REPORT-001). Report intake and the reporter's
 * own read. Authority is the caller's current participation in the reported
 * conversation, not a role label; reviewer routes are a later capability.
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('communication/message-reports')
@UseGuards(SupabaseGuard, RolesGuard)
export class MessageReportController {
  constructor(private readonly reports: MessageReportService) {}

  @Post()
  @SkipRoles()
  @ApiOperation({ summary: 'Report one message as a participant' })
  @ApiOkResponse({ type: MessageReportResponseDto })
  create(
    @Body() dto: CreateMessageReportDto,
    @Req() req: RoleScopedRequest,
  ): Promise<MessageReportResponseDto> {
    return this.reports.create(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Get(':id')
  @SkipRoles()
  @ApiOperation({ summary: 'Read the caller’s own message report' })
  @ApiOkResponse({ type: MessageReportResponseDto })
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<MessageReportResponseDto> {
    return this.reports.get(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      id,
    );
  }
}
