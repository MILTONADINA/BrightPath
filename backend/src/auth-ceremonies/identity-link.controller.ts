import {
  Body,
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
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireActorId } from '../common/require-actor-id';
import { AuthorizationSnapshotService } from './authorization-snapshot.service';
import {
  CeremonyOperation,
  CeremonyReleaseGuard,
} from './ceremony-release.guard';
import {
  AuthCeremoniesIdentityResultDto,
  AuthCeremoniesLinkIdentityDto,
  AuthCeremoniesSplitIdentityDto,
  AuthCeremoniesUnlinkIdentityDto,
} from './dto/auth-ceremonies-identity.dto';
import { IdentityLinkService } from './identity-link.service';
import { IdentityRepairService } from './identity-repair.service';

/**
 * FR-006 / FR-007 / FR-008 / FR-016: link, unlink and split are disabled in
 * release 1 (O-05-1); the release guard answers RELEASE.OPERATION.DISABLED
 * before authentication or validation, so no success path is reachable.
 */
@ApiTags('Auth ceremonies')
@ApiBearerAuth('supabase-jwt')
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED' })
@ApiForbiddenResponse({ description: 'AUTH.CAPABILITY.DENIED' })
@Controller('auth/identities')
@UseGuards(CeremonyReleaseGuard, SupabaseGuard)
@SkipSubscription()
export class IdentityLinkController {
  constructor(
    private readonly authz: AuthorizationSnapshotService,
    private readonly links: IdentityLinkService,
    private readonly repair: IdentityRepairService,
  ) {}

  private snapshot(req: AuthenticatedRequest) {
    const aal =
      (req.user as { aal?: unknown }).aal === 'aal2' ? 'aal2' : 'aal1';
    return this.authz.forRequest(req, {
      subjectId: requireActorId(req.user.sub),
      assurance: aal,
      leafSchoolId: null,
    });
  }

  @Post('link')
  @HttpCode(200)
  @CeremonyOperation('BP-IDENTITY-LINK-001')
  @ApiOperation({
    summary: 'Link a provider identity after fresh proof (disabled)',
  })
  @ApiOkResponse({ type: AuthCeremoniesIdentityResultDto })
  @ApiConflictResponse({ description: 'AUTH.IDENTITY.LINK_CONFLICT' })
  async link(
    @Req() req: AuthenticatedRequest,
    @Body() body: AuthCeremoniesLinkIdentityDto,
  ) {
    return this.links.link(await this.snapshot(req), body);
  }

  @Post('unlink')
  @HttpCode(200)
  @CeremonyOperation('BP-IDENTITY-UNLINK-001')
  @ApiOperation({
    summary: 'Unlink one provider identity, never the last (disabled)',
  })
  @ApiOkResponse({ type: AuthCeremoniesIdentityResultDto })
  async unlink(
    @Req() req: AuthenticatedRequest,
    @Body() body: AuthCeremoniesUnlinkIdentityDto,
  ) {
    return this.links.unlink(await this.snapshot(req), body);
  }

  @Post(':id/split')
  @HttpCode(200)
  @CeremonyOperation('BP-IDENTITY-REPAIR-001')
  @ApiOperation({
    summary: 'Record an evidence-reviewed split of a mistaken merge (disabled)',
  })
  @ApiOkResponse({ type: AuthCeremoniesIdentityResultDto })
  async split(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: AuthCeremoniesSplitIdentityDto,
  ) {
    return this.repair.split(await this.snapshot(req), id, body);
  }
}
