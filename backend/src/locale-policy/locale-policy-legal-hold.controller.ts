import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
} from '@nestjs/common';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  LocalePolicyIntentDto,
  LocalePolicySchoolQueryDto,
} from './dto/locale-policy-common.dto';
import {
  LocalePolicyDraftLegalHoldDto,
  LocalePolicyLegalHoldDraftDto,
  LocalePolicyLegalHoldDraftPageDto,
  LocalePolicyLegalHoldDto,
  LocalePolicyLegalHoldPageDto,
  LocalePolicyLegalHoldPageQueryDto,
  LocalePolicyLiftLegalHoldDto,
} from './dto/locale-policy-legal-hold.dto';
import {
  LocalePolicyHoldPeoplePageDto,
  LocalePolicyHoldPeopleQueryDto,
} from './dto/locale-policy-legal-hold-people.dto';
import { LocalePolicyHoldRoutes } from './locale-policy-legal-hold-authority.guard';
import { LocalePolicyLegalHoldService } from './locale-policy-legal-hold.service';
import {
  localePolicyActor,
  requireIntentId,
  type LocalePolicyRequest,
} from './locale-policy-request';
import {
  LocalePolicyRead,
  LocalePolicyWrite,
} from './locale-policy-route.decorators';

const holdActor = (req: LocalePolicyRequest) => ({
  ...localePolicyActor(req),
  sessionId: req.user?.sessionId ?? null,
});

/**
 * J128 routes, relative to /api/v1 (feature 24 LH-1): a person the school
 * named places a hold with a reason, a different named person publishes it,
 * and a named person who did not place it lifts it.
 */
@Controller('privacy/legal-holds')
@LocalePolicyHoldRoutes()
export class LocalePolicyLegalHoldController {
  constructor(private readonly holds: LocalePolicyLegalHoldService) {}

  @Post('drafts')
  @RequireMfaProof()
  @LocalePolicyWrite('PRIVACY_HOLD_DRAFT', 'Draft a legal hold')
  @ProjectedResponse(LocalePolicyLegalHoldDraftDto, { created: true })
  draft(
    @Request() req: LocalePolicyRequest,
    @Body() dto: LocalePolicyDraftLegalHoldDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<LocalePolicyLegalHoldDraftDto> {
    requireIntentId(key, dto.intent_id);
    return this.holds.draft(holdActor(req), dto);
  }

  @Post('drafts/:id/publish')
  @RequireMfaProof()
  @LocalePolicyWrite(
    'PRIVACY_HOLD_PUBLISH',
    'Publish a hold drafted by another person (named approver)',
  )
  @ProjectedResponse(LocalePolicyLegalHoldDto, { created: true })
  publish(
    @Request() req: LocalePolicyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() school: LocalePolicySchoolQueryDto,
    @Body() dto: LocalePolicyIntentDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<LocalePolicyLegalHoldDto> {
    requireIntentId(key, dto.intent_id);
    const actor = holdActor(req);
    return this.holds.publish(actor, id, school.organization_id, dto);
  }

  @Post(':id/lift')
  @RequireMfaProof()
  @LocalePolicyWrite(
    'PRIVACY_HOLD_LIFT',
    'Lift a hold (a named approver who did not place it)',
  )
  @ProjectedResponse(LocalePolicyLegalHoldDto, { created: true })
  lift(
    @Request() req: LocalePolicyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() school: LocalePolicySchoolQueryDto,
    @Body() dto: LocalePolicyLiftLegalHoldDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<LocalePolicyLegalHoldDto> {
    requireIntentId(key, dto.intent_id);
    const actor = holdActor(req);
    return this.holds.lift(actor, id, school.organization_id, dto);
  }

  @Get('people')
  @LocalePolicyRead(
    'PRIVACY_HOLD_READ',
    'Learners or staff of the school that a hold can name (max 100)',
  )
  @ProjectedResponse(LocalePolicyHoldPeoplePageDto)
  people(
    @Request() req: LocalePolicyRequest,
    @Query() query: LocalePolicyHoldPeopleQueryDto,
  ): Promise<LocalePolicyHoldPeoplePageDto> {
    return this.holds.people(localePolicyActor(req), query);
  }

  @Get('drafts')
  @LocalePolicyRead('PRIVACY_HOLD_READ', 'List hold drafts (max 100)')
  @ProjectedResponse(LocalePolicyLegalHoldDraftPageDto)
  drafts(
    @Request() req: LocalePolicyRequest,
    @Query() query: LocalePolicyLegalHoldPageQueryDto,
  ): Promise<LocalePolicyLegalHoldDraftPageDto> {
    return this.holds.listDrafts(localePolicyActor(req), query);
  }

  @Get()
  @LocalePolicyRead('PRIVACY_HOLD_READ', 'List holds (max 100)')
  @ProjectedResponse(LocalePolicyLegalHoldPageDto)
  list(
    @Request() req: LocalePolicyRequest,
    @Query() query: LocalePolicyLegalHoldPageQueryDto,
  ): Promise<LocalePolicyLegalHoldPageDto> {
    return this.holds.list(localePolicyActor(req), query);
  }
}
