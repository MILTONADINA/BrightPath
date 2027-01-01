import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  StoredSchoolCapability,
  StoredSchoolCapabilityGuard,
} from '../auth/role-grants/stored-school-capability.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { TertiaryPageQueryDto } from './dto/tertiary-base.dto';
import * as Dto from './dto/tertiary-draft.dto';
import { TertiaryDraftService } from './tertiary-draft.service';
import { replayDuty } from './tertiary-replay.helper';
import { tertiaryActor } from './tertiary-scope.helper';
import { TERTIARY_STAFF_THROTTLE } from './tertiary-throttle';

/** Policy and offering drafts, published only by a second person. */
@ApiTags('Tertiary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Throttle(TERTIARY_STAFF_THROTTLE)
@Controller('tertiary')
@UseGuards(SupabaseGuard, StoredSchoolCapabilityGuard)
export class TertiaryDraftController {
  constructor(private readonly drafts: TertiaryDraftService) {}

  @Post('policy-drafts')
  @HttpCode(HttpStatus.CREATED)
  @StoredSchoolCapability('tertiary.policy.publish')
  @replayDuty('tertiary.policy.publish')
  @ApiOperation({ summary: 'Draft a tertiary policy' })
  @ApiCreatedResponse({ type: Dto.TertiaryDraftWriteView })
  draftPolicy(
    @Req() req: RoleScopedRequest,
    @Body() dto: Dto.TertiaryPolicyDraftDto,
  ) {
    return this.drafts.draftPolicy(tertiaryActor(req), dto);
  }

  @Get('policy-drafts')
  @StoredSchoolCapability('tertiary.policy.publish')
  @ApiOperation({ summary: 'List tertiary policy drafts (limit <= 100)' })
  @ApiOkResponse({ type: Dto.TertiaryDraftPageView })
  policyDrafts(
    @Req() req: RoleScopedRequest,
    @Query() query: TertiaryPageQueryDto,
  ) {
    return this.drafts.list(tertiaryActor(req), 'policy', query);
  }

  @Post('policy-drafts/:id/publication')
  @HttpCode(HttpStatus.CREATED)
  @StoredSchoolCapability('tertiary.policy.publish')
  @replayDuty('tertiary.policy.publish')
  @ApiOperation({ summary: 'Publish a policy drafted by another person' })
  @ApiCreatedResponse({ type: Dto.TertiaryPublicationView })
  publishPolicy(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: Dto.TertiaryDraftPublicationDto,
  ) {
    return this.drafts.publish(tertiaryActor(req), 'policy', id, dto);
  }

  @Post('offering-drafts')
  @HttpCode(HttpStatus.CREATED)
  @StoredSchoolCapability('tertiary.programme.publish')
  @replayDuty('tertiary.programme.publish')
  @ApiOperation({ summary: 'Draft a programme offering' })
  @ApiCreatedResponse({ type: Dto.TertiaryDraftWriteView })
  draftOffering(
    @Req() req: RoleScopedRequest,
    @Body() dto: Dto.TertiaryOfferingDraftDto,
  ) {
    return this.drafts.draftOffering(tertiaryActor(req), dto);
  }

  @Get('offering-drafts')
  @StoredSchoolCapability('tertiary.programme.publish')
  @ApiOperation({ summary: 'List programme offering drafts (limit <= 100)' })
  @ApiOkResponse({ type: Dto.TertiaryDraftPageView })
  offeringDrafts(
    @Req() req: RoleScopedRequest,
    @Query() query: TertiaryPageQueryDto,
  ) {
    return this.drafts.list(tertiaryActor(req), 'offering', query);
  }

  @Post('offering-drafts/:id/publication')
  @HttpCode(HttpStatus.CREATED)
  @StoredSchoolCapability('tertiary.programme.publish')
  @replayDuty('tertiary.programme.publish')
  @ApiOperation({ summary: 'Publish an offering drafted by another person' })
  @ApiCreatedResponse({ type: Dto.TertiaryPublicationView })
  publishOffering(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: Dto.TertiaryDraftPublicationDto,
  ) {
    return this.drafts.publish(tertiaryActor(req), 'offering', id, dto);
  }
}
