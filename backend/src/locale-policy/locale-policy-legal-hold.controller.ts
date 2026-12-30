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
import { LocalePolicyLegalHoldService } from './locale-policy-legal-hold.service';
import {
  localePolicyActor,
  requireIntentId,
  type LocalePolicyRequest,
} from './locale-policy-request';
import {
  LocalePolicyRead,
  LocalePolicySchoolRoutes,
  LocalePolicyWrite,
} from './locale-policy-route.decorators';

/**
 * J128 routes, relative to /api/v1 (feature 24 LH-1): draft, publish by a
 * different named person, lift by a different named person, read.
 */
@Controller('privacy/legal-holds')
@LocalePolicySchoolRoutes()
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
    return this.holds.draft(localePolicyActor(req), dto);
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
    const actor = localePolicyActor(req);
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
    const actor = localePolicyActor(req);
    return this.holds.lift(actor, id, school.organization_id, dto);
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
