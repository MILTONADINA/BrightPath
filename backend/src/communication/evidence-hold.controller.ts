import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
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

/**
 * features/feature-09 FR-004 (BP-COMMS-EVIDENCE-PRESERVE-001). Placing a hold is a
 * separately authorized act, not a sender or moderator power: only PLATFORM_ADMIN may
 * place one, in the tenant of its JWT. No route in this controller returns the held
 * content; readers of preserved evidence are a later, separately authorized capability.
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
}
