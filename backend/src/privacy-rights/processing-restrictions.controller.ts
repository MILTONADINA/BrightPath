import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';
import { privacyGrants } from '../common/capabilities/privacy-rights.capabilities';
import { ProcessingRestrictionService } from './processing-restriction.service';
import { ProcessingRestrictionBoundaryService } from './processing-restriction-boundary.service';
import { privacyActor } from './privacy-actor.helper';
import {
  PrivacyApplyRestrictionDto,
  PrivacyCheckRestrictionDto,
  PrivacyLiftRestrictionDto,
  PrivacyListRestrictionsQueryDto,
  PrivacyRestrictionCheckResultDto,
} from './dto/privacy-restriction.dto';
import {
  PrivacyRestrictionPageView,
  PrivacyRestrictionView,
} from './dto/privacy-rights-response.dto';

const IDEMPOTENCY_HEADER = {
  name: 'Idempotency-Key',
  required: true,
  description:
    'Required on every mutation; same key with a different payload is 409',
};

/** Feature 83 FR-017 / US-83.10 (BP-RIGHTS-RESTRICT-001). Deferred, deny by default. */
@ApiTags('privacy')
@Controller('privacy/restrictions')
@UseGuards(SupabaseGuard, RolesGuard)
export class ProcessingRestrictionsController {
  constructor(
    private readonly restrictions: ProcessingRestrictionService,
    private readonly boundary: ProcessingRestrictionBoundaryService,
  ) {}

  @Post()
  @Roles(...privacyGrants('privacy.restriction.apply'))
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({
    summary: 'Apply a restriction or objection by purpose and data class',
  })
  @ApiResponse({
    status: 201,
    type: PrivacyRestrictionView,
    description: 'The restriction',
  })
  apply(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Body() dto: PrivacyApplyRestrictionDto,
  ) {
    return this.restrictions.apply(privacyActor(user, req), dto);
  }

  @Post(':id/lift')
  @HttpCode(200)
  @Roles(...privacyGrants('privacy.restriction.lift'))
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({
    summary: 'Lift one restriction; other purposes stay restricted',
  })
  @ApiResponse({
    status: 200,
    type: PrivacyRestrictionView,
    description: 'The lifted restriction',
  })
  @ApiResponse({
    status: 409,
    description:
      'RIGHTS.RESTRICTION.ALREADY_LIFTED or RIGHTS.CASE.VERSION_STALE',
  })
  lift(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PrivacyLiftRestrictionDto,
  ) {
    return this.restrictions.lift(privacyActor(user, req), id, dto);
  }

  @Get()
  @Roles(...privacyGrants('privacy.restriction.read'))
  @ApiOperation({
    summary: 'List restrictions in the caller scope (keyset, at most 100)',
  })
  @ApiResponse({
    status: 200,
    type: PrivacyRestrictionPageView,
    description: 'Page of restrictions',
  })
  list(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Query() query: PrivacyListRestrictionsQueryDto,
  ) {
    return this.restrictions.list(privacyActor(user, req), query);
  }

  @Post('check')
  @HttpCode(200)
  @Roles(...privacyGrants('privacy.restriction.read'))
  @ApiOperation({
    summary: 'Would this dependent operation stop at the restriction boundary?',
  })
  @ApiResponse({ status: 200, type: PrivacyRestrictionCheckResultDto })
  check(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Body() dto: PrivacyCheckRestrictionDto,
  ) {
    return this.boundary.check(privacyActor(user, req), dto);
  }
}
