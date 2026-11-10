import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { InstitutionModelConsentService } from './institution-model-consent.service';
import { InstitutionModelMessagingService } from './institution-model-messaging.service';
import {
  INSTITUTION_MODEL_ROLES,
  institutionActorOf,
} from './institution-model-scope.helper';
import {
  DispatchThankYouDto,
  QueueThankYouDto,
  SetMessageConsentDto,
} from './dto/institution-model.dto';

/** BPB-INSTITUTION-MODEL: thank-you consent, queue and dispatch recheck (FR-012). */
@ApiTags('Institution model')
@Controller('institution-model')
@UseGuards(SupabaseGuard, RolesGuard)
export class InstitutionModelMessagingController {
  constructor(
    private readonly messaging: InstitutionModelMessagingService,
    private readonly consent: InstitutionModelConsentService,
  ) {}

  @Post('message-consents')
  @Roles(...INSTITUTION_MODEL_ROLES)
  @ApiOperation({
    summary:
      'Set current consent, enablement and recipient facts for a subject, purpose and channel',
  })
  setConsent(
    @Req() req: AuthenticatedRequest,
    @Body() dto: SetMessageConsentDto,
  ) {
    return this.consent.setConsent(
      institutionActorOf(req, dto.organization_id),
      dto,
    );
  }

  @Post('thank-you-messages')
  @Roles(...INSTITUTION_MODEL_ROLES)
  @ApiOperation({
    summary:
      'Queue a thank-you message; nothing is sent until dispatch rechecks consent and recipient (idempotent by intent_id)',
  })
  queue(@Req() req: AuthenticatedRequest, @Body() dto: QueueThankYouDto) {
    return this.messaging.queue(
      institutionActorOf(req, dto.organization_id),
      dto,
    );
  }

  @Post('thank-you-messages/:id/dispatch')
  @Roles(...INSTITUTION_MODEL_ROLES)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({
    summary:
      'Dispatch a queued thank-you after rechecking consent, recipient and disclosure; a denial is 409 with the refusal',
  })
  dispatch(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DispatchThankYouDto,
  ) {
    return this.messaging.dispatch(
      institutionActorOf(req, dto.organization_id),
      id,
    );
  }
}
