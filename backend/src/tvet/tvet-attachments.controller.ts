import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { TvetService } from './tvet.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  ATTACHMENT_DESK_ROLES,
  ATTACHMENT_MANAGE_ROLES,
  ATTACHMENT_READ_ROLES,
} from './tvet-attachment-access';
import {
  CreateAttachmentDto,
  UpdateAttachmentDto,
  AttachmentsQueryDto,
} from './dto/tvet.dto';
import {
  tvetOrganizationCaller,
  TvetOrganizationRequest,
} from './tvet-organization-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

const attachmentCaller = (req: Request) =>
  tvetOrganizationCaller(req as Request & TvetOrganizationRequest);

/**
 * TVET Attachments Controller
 * Handles industry attachments.
 */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetAttachmentsController {
  constructor(private readonly tvetService: TvetService) {}

  @Post('attachments')
  @Roles(...ATTACHMENT_DESK_ROLES)
  @ApiOperation({ summary: 'Create an industry attachment placement' })
  createAttachment(@Body() dto: CreateAttachmentDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.tvetService.createAttachment(
      {
        ...dto,
        tenant_id: tenantId,
        proposed_by: requireActorId(req.user?.sub),
      },
      attachmentCaller(req),
    );
  }

  @Get('attachments')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation({ summary: 'List industry attachments' })
  findAttachments(@Req() req: Request, @Query() query: AttachmentsQueryDto) {
    return this.tvetService.findAttachments(
      requireTenantId(req.user?.tenant_id),
      {
        ...query,
        upcoming: query.upcoming === 'true',
        ongoing: query.ongoing === 'true',
      },
      attachmentCaller(req),
    );
  }

  @Get('attachments/:id')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation({ summary: 'Get attachment by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findAttachment(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.tvetService.findAttachmentById(
      id,
      requireTenantId(req.user?.tenant_id),
      attachmentCaller(req),
    );
  }

  @Patch('attachments/:id')
  @Roles(...ATTACHMENT_MANAGE_ROLES)
  @ApiOperation({ summary: 'Update an attachment' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateAttachment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAttachmentDto,
    @Req() req: Request,
  ) {
    return this.tvetService.updateAttachment(
      id,
      requireTenantId(req.user?.tenant_id),
      dto,
      attachmentCaller(req),
    );
  }
}
