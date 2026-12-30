import {
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { requireActorId } from '../common/require-actor-id';
import { SameTenantUserGuard } from './same-tenant-user.guard';
import { SecurityWriteService } from './security-write.service';
import { PrincipalSessionRevokeResponseDto } from './dto/security-write.dto';

export const SESSION_REVOKE_CAPABILITY = 'BP-SESSION-REVOKE-001' as const;

/**
 * BP-SESSION-REVOKE-001 (named principal) under OWNER-GRANT-001: an
 * administrator ends every active session of one person at a school they hold
 * a CURRENT grant for. Authority is the role-grant store, never a user_roles
 * label: SchoolCapabilityGuard admits only a live grant whose catalogue role
 * carries the capability and narrows the request scope to the granted schools;
 * SameTenantUserGuard then answers ONE 404 "User not found" for a target
 * outside those schools, in another tenant or unknown (AZ-041,
 * INV-TENANCY-041), so the route is no oracle for which ids are people in a
 * sibling school; the service re-checks the same scope before any effect.
 */
@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('security')
// INV-TENANCY-041: the target guard runs after the scope is published.
@UseGuards(SupabaseGuard, SchoolCapabilityGuard, SameTenantUserGuard)
@SchoolCapability(SESSION_REVOKE_CAPABILITY)
export class PrincipalSessionRevokeController {
  constructor(private readonly writes: SecurityWriteService) {}

  @Post('sessions/:userId/revoke-all')
  @HttpCode(200)
  // INV-CONTRACT-032: the released operationId is kept across the move.
  @ApiOperation({
    summary: 'Revoke all of a user’s sessions',
    operationId: 'SecurityWriteController_revokeAll',
  })
  @ApiOkResponse({ type: PrincipalSessionRevokeResponseDto })
  @ApiNotFoundResponse({ description: 'User not found in tenant' })
  revokeAll(
    @Req() req: SchoolCapabilityRequest,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<PrincipalSessionRevokeResponseDto> {
    return this.writes.signOutAll(
      requireActorId(req.user?.sub),
      userId,
      req.organizationScope ?? { tenantWide: false, organizationIds: [] },
    );
  }
}
