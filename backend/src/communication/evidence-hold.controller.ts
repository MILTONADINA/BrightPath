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
  ApiGoneResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import {
  CreateEvidenceHoldDto,
  EvidenceHoldResponseDto,
} from './dto/evidence-hold.dto';
import { EvidenceHoldService } from './evidence-hold.service';
import { EvidenceSnapshotResponseDto } from './evidence-hold-rules.helper';

/**
 * features/feature-09 FR-004 (BP-COMMS-EVIDENCE-PRESERVE-001). Placing a hold is a
 * separately authorized act, not a sender or moderator power: only PLATFORM_ADMIN may
 * place one, in the tenant of its JWT. The held content is returned only by the read
 * route, and only to a holder of the separate communication.evidence.read capability.
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('communication/evidence-holds')
@UseGuards(SupabaseGuard, RolesGuard)
export class EvidenceHoldController {
  constructor(private readonly holds: EvidenceHoldService) {}

  @Post()
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({
    summary: 'Place a safeguarding or dispute evidence hold on one message',
  })
  @ApiOkResponse({ type: EvidenceHoldResponseDto })
  place(
    @Body() dto: CreateEvidenceHoldDto,
    @Req() req: RoleScopedRequest,
  ): Promise<EvidenceHoldResponseDto> {
    return this.holds.place(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Get(':id/snapshot')
  // FR-004 / FR-024: no role label reads evidence; the capability in the service is
  // the only authority (deny-by-default until a grant source exists).
  @SkipRoles()
  @ApiOperation({
    summary:
      'Read the held evidence snapshot (requires communication.evidence.read)',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Evidence hold id' })
  @ApiOkResponse({ type: EvidenceSnapshotResponseDto })
  @ApiNotFoundResponse({ description: 'COMM.EVIDENCE_HOLD.NOT_FOUND' })
  @ApiGoneResponse({ description: 'COMM.EVIDENCE_HOLD.EXPIRED' })
  readSnapshot(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<EvidenceSnapshotResponseDto> {
    return this.holds.readSnapshot(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      id,
    );
  }
}
