import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { COMM_SENDER_ROLES, commTenantOrThrow } from './comm-admin.access';
import { CommunicationPreviewCheckService } from './communication-preview-check.service';
import {
  CreatePreviewCheckDto,
  PreviewCheckResultDto,
} from './dto/communication-preview-check.dto';

type PreviewCheckRequest = Request & RoleScopedRequest;

/**
 * POST /communication/preview-checks records the preview-minimisation decision
 * for an outbound email or SMS before any provider effect (features/feature-09
 * FR-002, FR-017). A refused decision is a recorded result, not an error: the
 * caller learns the categories and must rewrite the text.
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('communication/preview-checks')
@UseGuards(SupabaseGuard, RolesGuard)
export class CommunicationPreviewCheckController {
  constructor(private readonly service: CommunicationPreviewCheckService) {}

  @Post()
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({
    summary:
      'Record a sensitive-detail preview check for an email or SMS (idempotent by intent_id)',
  })
  @ApiResponse({ status: 201, type: PreviewCheckResultDto })
  recordCheck(
    @Req() req: PreviewCheckRequest,
    @Body() dto: CreatePreviewCheckDto,
  ): Promise<PreviewCheckResultDto> {
    return this.service.recordCheck(
      commTenantOrThrow(req),
      requireActorId(req.user?.sub),
      dto,
    );
  }
}
