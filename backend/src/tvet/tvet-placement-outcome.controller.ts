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
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { PlacementOutcomeDto } from './dto/placement-outcome.dto';
import { ATTACHMENT_READ_ROLES } from './tvet-attachment-access';
import {
  tvetOrganizationCaller,
  TvetOrganizationRequest,
} from './tvet-organization-scope.helper';
import { TvetPlacementOutcomeService } from './tvet-placement-outcome.service';

/** feature-92 FR-012: the placement outcome transition (replaces /complete). */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetPlacementOutcomeController {
  constructor(private readonly outcomes: TvetPlacementOutcomeService) {}

  // Route door only: authority is the placement.outcome.record capability grant.
  @Post('attachments/:id/outcomes')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation({
    summary:
      'Record a reasoned completed, incomplete, suspended or terminated outcome (capability placement.outcome.record; idempotent by intent_id; checks base_version)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: PlacementOutcomeDto })
  record(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PlacementOutcomeDto,
    @Req() req: Request,
  ) {
    return this.outcomes.record(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
      tvetOrganizationCaller(req as Request & TvetOrganizationRequest)
        .organizationScope,
    );
  }
}
