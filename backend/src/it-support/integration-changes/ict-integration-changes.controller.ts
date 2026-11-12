import { Body, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Post, Query, Request, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  IctAdminCapabilityGuard,
  type IctAdminScopedRequest,
  RequireIctAdminCapability,
  requireIctAdminScope,
} from '../services/ict-admin-capability.guard';
import { requireIctIdempotencyKey } from '../services/ict-intent.helper';
import { IctReleaseAuthorityGuard, IctReleaseOperation } from '../services/ict-release-authority.guard';
import {
  IctIntegrationChangeApplyDto,
  IctIntegrationChangeListQueryDto,
  IctIntegrationChangePageDto,
  IctIntegrationChangeProposeDto,
  IctIntegrationChangeResponseDto,
  IctIntegrationChangeReviewDto,
} from './ict-integration-changes.dto';
import { IctIntegrationApplyService } from './ict-integration-apply.service';
import { IctIntegrationChangesService } from './ict-integration-changes.service';

const ADMIN = 'BP-ICT-INTEGRATION-ADMIN-001' as const;
const FIVE_PER_MINUTE = { long: { limit: 5, ttl: 60000 } };

/**
 * Feature 20 US-20.5 / FR-012 routes, relative to /api/v1. Each route needs its
 * own capability of the separate triple (propose / review / apply; review also
 * gates the list). No `ict.support.*` helpdesk grant satisfies any of them.
 */
@ApiTags('IT Support - Integration Changes')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'No session' })
@ApiForbiddenResponse({ description: 'Integration capability missing (helpdesk access is refused)' })
@ApiNotFoundResponse({ description: 'Unknown or out-of-scope record, or operation not admitted by the release profile' })
@Controller('it-support/integration-changes')
@UseGuards(IctReleaseAuthorityGuard, SupabaseGuard, IctAdminCapabilityGuard)
export class IctIntegrationChangesController {
  constructor(
    private readonly changes: IctIntegrationChangesService,
    private readonly applier: IctIntegrationApplyService,
  ) {}

  @Get()
  @IctReleaseOperation(ADMIN)
  @RequireIctAdminCapability('ict.integration.review')
  @ApiOperation({ summary: 'List integration configuration changes for review' })
  @ApiOkResponse({ type: IctIntegrationChangePageDto })
  @ApiBadRequestResponse({ description: 'Invalid cursor or limit' })
  list(@Request() req: IctAdminScopedRequest, @Query() query: IctIntegrationChangeListQueryDto): Promise<IctIntegrationChangePageDto> {
    return this.changes.list(requireIctAdminScope(req), query);
  }

  @Post()
  @IctReleaseOperation(ADMIN)
  @RequireIctAdminCapability('ict.integration.propose')
  @Throttle(FIVE_PER_MINUTE)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({ summary: 'Propose a change bound to an exact provider account and environment' })
  @ApiCreatedResponse({ type: IctIntegrationChangeResponseDto })
  @ApiBadRequestResponse({ description: 'Validation failed (including a secret-shaped reference)' })
  @ApiConflictResponse({ description: 'Intent reused for a different request' })
  propose(
    @Request() req: IctAdminScopedRequest,
    @Headers('idempotency-key') key: string | undefined,
    @Headers('x-idempotency-key') legacyKey: string | undefined,
    @Body() dto: IctIntegrationChangeProposeDto,
  ): Promise<IctIntegrationChangeResponseDto> {
    requireIctIdempotencyKey(key, legacyKey);
    return this.changes.propose(requireIctAdminScope(req), dto);
  }

  @Post(':id/review')
  @HttpCode(200)
  @IctReleaseOperation(ADMIN)
  @RequireIctAdminCapability('ict.integration.review')
  @Throttle(FIVE_PER_MINUTE)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({ summary: 'Approve or reject; binds the exact account, environment and evidence the reviewer saw' })
  @ApiOkResponse({ type: IctIntegrationChangeResponseDto })
  @ApiConflictResponse({ description: 'Version/state conflict or intent reused' })
  @ApiUnprocessableEntityResponse({ description: 'ICT.INTEGRATION.REVIEWER_REQUIRED (reviewer is the proposer) or ICT.INTEGRATION.STALE_BINDING' })
  review(
    @Request() req: IctAdminScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') key: string | undefined,
    @Headers('x-idempotency-key') legacyKey: string | undefined,
    @Body() dto: IctIntegrationChangeReviewDto,
  ): Promise<IctIntegrationChangeResponseDto> {
    requireIctIdempotencyKey(key, legacyKey);
    return this.changes.review(requireIctAdminScope(req), id, dto);
  }

  @Post(':id/apply')
  @HttpCode(200)
  @IctReleaseOperation(ADMIN)
  @RequireIctAdminCapability('ict.integration.apply')
  @Throttle(FIVE_PER_MINUTE)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({ summary: 'Apply an approved change under the exact current binding (provider effect disabled, O-20-1)' })
  @ApiOkResponse({ type: IctIntegrationChangeResponseDto })
  @ApiConflictResponse({ description: 'Version/state conflict or intent reused' })
  @ApiUnprocessableEntityResponse({ description: 'ICT.INTEGRATION.REVIEWER_REQUIRED, ICT.INTEGRATION.STALE_BINDING or ICT.INTEGRATION.EFFECT_DISABLED; no effect' })
  apply(
    @Request() req: IctAdminScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') key: string | undefined,
    @Headers('x-idempotency-key') legacyKey: string | undefined,
    @Body() dto: IctIntegrationChangeApplyDto,
  ): Promise<IctIntegrationChangeResponseDto> {
    requireIctIdempotencyKey(key, legacyKey);
    return this.applier.apply(requireIctAdminScope(req), id, dto);
  }
}
