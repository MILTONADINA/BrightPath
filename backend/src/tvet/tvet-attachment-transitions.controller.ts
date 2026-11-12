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
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  ATTACHMENT_APPROVAL_ROLES,
  ATTACHMENT_GRADING_ROLES,
  ATTACHMENT_MANAGE_ROLES,
} from './tvet-attachment-access';
import { CompleteAttachmentDto, GradeAttachmentDto } from './dto/tvet.dto';
import { ApproveAttachmentDto } from './dto/approve-attachment.dto';
import { StartAttachmentDto } from './dto/placement-plan.dto';
import {
  tvetOrganizationCaller,
  TvetOrganizationRequest,
} from './tvet-organization-scope.helper';
import { TvetService } from './tvet.service';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

const caller = (req: Request) =>
  tvetOrganizationCaller(req as Request & TvetOrganizationRequest);

/** State-machine transitions split from attachment CRUD for route clarity. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetAttachmentTransitionsController {
  constructor(private readonly tvetService: TvetService) {}

  @Post('attachments/:id/approve')
  @Roles(...ATTACHMENT_APPROVAL_ROLES)
  @ApiOperation({
    summary:
      'Approve an attachment placement (idempotent by intent_id; checks base_version and proposer)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: ApproveAttachmentDto })
  approveAttachment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApproveAttachmentDto,
    @Req() req: Request,
  ) {
    return this.tvetService.approveAttachment(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
      caller(req),
    );
  }

  @Post('attachments/:id/start')
  @Roles(...ATTACHMENT_MANAGE_ROLES)
  @ApiOperation({
    summary:
      'Start an approved placement after revalidating authority (idempotent by intent_id)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: StartAttachmentDto })
  startAttachment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: StartAttachmentDto,
    @Req() req: Request,
  ) {
    return this.tvetService.startAttachment(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
      caller(req),
    );
  }

  // Retired routes still authenticate the caller's tenant, then refuse with a
  // coded error that names the replacement; the bodies are not read.
  @Post('attachments/:id/complete')
  @Roles(...ATTACHMENT_APPROVAL_ROLES)
  @ApiOperation({
    summary:
      'Retired: completing by score. Use POST /tvet/attachments/:id/outcomes',
    deprecated: true,
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  completeAttachment(
    @Param('id', ParseUUIDPipe) _id: string,
    @Body() _dto: CompleteAttachmentDto,
    @Req() req: Request,
  ) {
    requireTenantId(req.user?.tenant_id);
    return this.tvetService.completeAttachment();
  }

  @Post('attachments/:id/grade')
  @Roles(...ATTACHMENT_GRADING_ROLES)
  @ApiOperation({
    summary:
      'Retired: the two-score average grade. Use POST /tvet/attachments/:id/assessments',
    deprecated: true,
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  gradeAttachment(
    @Param('id', ParseUUIDPipe) _id: string,
    @Body() _dto: GradeAttachmentDto,
    @Req() req: Request,
  ) {
    requireTenantId(req.user?.tenant_id);
    return this.tvetService.gradeAttachment();
  }
}
