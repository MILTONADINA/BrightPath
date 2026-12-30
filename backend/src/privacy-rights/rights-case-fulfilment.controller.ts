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
import { ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';
import { privacyGrants } from '../common/capabilities/privacy-rights.capabilities';
import { RightsCaseFulfilmentService } from './rights-case-fulfilment.service';
import { privacyActor } from './privacy-actor.helper';
import { IDEMPOTENCY_HEADER } from './rights-case-api-helper';
import {
  PrivacyAppendCorrectionDto,
  PrivacyCloseRightsCaseDto,
  PrivacyRecordWorkItemAttemptDto,
  PrivacyWorkItemParamsDto,
} from './dto/privacy-rights-fulfilment.dto';
import {
  PrivacyCorrectionLinkView,
  PrivacyRightsCaseClosureView,
  PrivacyWorkItemAttemptView,
} from './dto/privacy-rights-response.dto';

/** Feature 83 US-83.9 / US-83.11: work items, corrections and closure. */
@ApiTags('privacy')
@Controller('privacy/rights-cases')
@UseGuards(SupabaseGuard, RolesGuard)
export class RightsCaseFulfilmentController {
  constructor(private readonly fulfilment: RightsCaseFulfilmentService) {}

  @Post(':id/work-items/:store/attempts')
  @HttpCode(200)
  @Roles(...privacyGrants('privacy.rights_case.fulfil'))
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({
    summary: 'Record one work-item attempt (idempotent per attempt id)',
  })
  @ApiResponse({
    status: 200,
    type: PrivacyWorkItemAttemptView,
    description: 'Work-item state after the attempt',
  })
  @ApiResponse({ status: 404, description: 'RIGHTS.SUBJECT.UNRESOLVED' })
  recordAttempt(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Param() params: PrivacyWorkItemParamsDto,
    @Body() dto: PrivacyRecordWorkItemAttemptDto,
  ) {
    return this.fulfilment.recordAttempt(
      privacyActor(user, req),
      params.id,
      params.store,
      dto,
    );
  }

  @Post(':id/close')
  @HttpCode(200)
  @Roles(...privacyGrants('privacy.rights_case.close'))
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({
    summary: 'Close the case with an immutable copy-by-copy receipt',
  })
  @ApiResponse({
    status: 200,
    type: PrivacyRightsCaseClosureView,
    description: 'Closure receipt',
  })
  @ApiResponse({
    status: 409,
    description: 'RIGHTS.CASE.NOT_CLOSABLE while a work item is open',
  })
  close(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PrivacyCloseRightsCaseDto,
  ) {
    return this.fulfilment.close(privacyActor(user, req), id, dto);
  }

  @Post(':id/corrections')
  @Roles(...privacyGrants('privacy.correction.append'))
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({
    summary:
      'Append a correction link to the superseded fact (never overwrites)',
  })
  @ApiResponse({
    status: 201,
    type: PrivacyCorrectionLinkView,
    description: 'The appended link',
  })
  @ApiResponse({ status: 422, description: 'RIGHTS.CORRECTION.NOT_APPEND' })
  appendCorrection(
    @CurrentUser() user: AuthUser,
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PrivacyAppendCorrectionDto,
  ) {
    return this.fulfilment.appendCorrection(privacyActor(user, req), id, dto);
  }
}
