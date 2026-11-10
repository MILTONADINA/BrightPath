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
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  requireRequestTenantId,
  requireRequestUserId,
} from '../common/guards/request-user-id';
import { ExportLifecycleDisabledGuard } from './export-lifecycle-disabled.guard';
import {
  ExportPhysicalIssueService,
  type PhysicalIssueView,
} from './export-physical-issue.service';
import { CreatePhysicalIssueDto } from './dto/create-physical-issue.dto';

/**
 * FR-016: physical issue custody receipt. Shipped disabled in
 * FIRST_SCHOOL_PORTAL_V1 by ExportLifecycleDisabledGuard, which refuses before
 * authentication or any domain read.
 */
@ApiTags('Export')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('exports')
@UseGuards(ExportLifecycleDisabledGuard, SupabaseGuard)
export class ExportPhysicalIssueController {
  constructor(private readonly issues: ExportPhysicalIssueService) {}

  @Post(':id/physical-issue')
  @ApiOperation({
    summary:
      'Record the custody receipt of a physical issue of a READY export (FR-016)',
  })
  issue(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CreatePhysicalIssueDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<PhysicalIssueView> {
    return this.issues.recordPhysicalIssue(
      requireRequestUserId(req),
      requireRequestTenantId(req),
      id,
      body.recipient_id,
    );
  }
}
