import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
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
import {
  InstitutionModelMessageConsentRecordDto,
  InstitutionModelThankYouMessageDto,
} from './dto/institution-model-response.dto';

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
  @ApiCreatedResponse({ type: InstitutionModelMessageConsentRecordDto })
  setConsent(
    @Req() req: AuthenticatedRequest,
    @Body() dto: SetMessageConsentDto,
  ): Promise<InstitutionModelMessageConsentRecordDto> {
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
  @ApiCreatedResponse({ type: InstitutionModelThankYouMessageDto })
  queue(
    @Req() req: AuthenticatedRequest,
    @Body() dto: QueueThankYouDto,
  ): Promise<InstitutionModelThankYouMessageDto> {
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
  @ApiCreatedResponse({
    type: InstitutionModelThankYouMessageDto,
    description: 'The message after dispatch (or as already dispatched)',
  })
  dispatch(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DispatchThankYouDto,
  ): Promise<InstitutionModelThankYouMessageDto | null> {
    return this.messaging.dispatch(
      institutionActorOf(req, dto.organization_id),
      id,
    );
  }
}
