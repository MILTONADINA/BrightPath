import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { NamedLifecycleIntentDto } from '../approver-grants/named-lifecycle.dto';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import {
  ProfileCellDraftDto,
  ProfileCellDraftPageDto,
  ProfileCellDraftViewDto,
  ProfileCellPageDto,
  ProfileCellPageQueryDto,
  ProfileCellPublicationViewDto,
} from './dto/profile-cell-lifecycle.dto';
import { ProfileCellLifecycleService } from './profile-cell-lifecycle.service';

type IdentityRequest = { user?: { sub?: string | null } };

/** J124 routes (feature 08 PC-1): platform operators only. */
@ApiTags('Cohort Profiles')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Platform operator authority required' })
@Controller('platform/profile-cells')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
export class ProfileCellLifecycleController {
  constructor(private readonly cells: ProfileCellLifecycleService) {}

  @Post('drafts')
  @RequireMfaProof()
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ProjectedResponse(ProfileCellDraftViewDto, { created: true })
  draft(@Req() req: IdentityRequest, @Body() dto: ProfileCellDraftDto) {
    return this.cells.draft(requestGrantPrincipalId(req), dto);
  }

  @Post('drafts/:id/publish')
  @RequireMfaProof()
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ProjectedResponse(ProfileCellPublicationViewDto, { created: true })
  publish(
    @Req() req: IdentityRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: NamedLifecycleIntentDto,
  ) {
    const actorId = requestGrantPrincipalId(req);
    return this.cells.publish(actorId, id, dto.intent_id);
  }

  @Get('drafts')
  @ProjectedResponse(ProfileCellDraftPageDto)
  drafts(@Query() query: ProfileCellPageQueryDto) {
    return this.cells.listDrafts(query);
  }

  @Get()
  @ProjectedResponse(ProfileCellPageDto)
  list(@Query() query: ProfileCellPageQueryDto) {
    return this.cells.list(query);
  }
}
