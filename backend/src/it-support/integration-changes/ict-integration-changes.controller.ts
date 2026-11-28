import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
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
import {
  IctReleaseAuthorityGuard,
  IctReleaseOperation,
} from '../services/ict-release-authority.guard';
import * as dtos from './ict-integration-changes.dto';
import { IctIntegrationApplyService } from './ict-integration-apply.service';
import { IctIntegrationChangesService } from './ict-integration-changes.service';
import * as doc from './ict-integration-changes.controller.swagger';

const ADMIN = 'BP-ICT-INTEGRATION-ADMIN-001' as const;
const FIVE_PER_MINUTE = { long: { limit: 5, ttl: 60000 } };

/**
 * Feature 20 US-20.5 / FR-012 routes, relative to /api/v1. Each route needs its
 * own capability of the separate triple (propose / review / apply; review also
 * gates the list). No `ict.support.*` helpdesk grant satisfies any of them.
 */
@ApiTags('IT Support - Integration Changes')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse(doc.CLASS_UNAUTHORIZED)
@ApiForbiddenResponse(doc.CLASS_FORBIDDEN)
@ApiNotFoundResponse(doc.CLASS_NOT_FOUND)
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
  @ApiOperation(doc.LIST_OPERATION)
  @ApiOkResponse(doc.LIST_OK)
  @ApiBadRequestResponse(doc.LIST_BAD_REQUEST)
  list(
    @Request() req: IctAdminScopedRequest,
    @Query() query: dtos.IctIntegrationChangeListQueryDto,
  ): Promise<dtos.IctIntegrationChangePageDto> {
    return this.changes.list(requireIctAdminScope(req), query);
  }

  @Post()
  @IctReleaseOperation(ADMIN)
  @RequireIctAdminCapability('ict.integration.propose')
  @Throttle(FIVE_PER_MINUTE)
  @ApiHeader(doc.IDEMPOTENCY_KEY_HEADER)
  @ApiOperation(doc.PROPOSE_OPERATION)
  @ApiCreatedResponse(doc.PROPOSE_CREATED)
  @ApiBadRequestResponse(doc.PROPOSE_BAD_REQUEST)
  @ApiConflictResponse(doc.PROPOSE_CONFLICT)
  propose(
    @Request() req: IctAdminScopedRequest,
    @Headers('idempotency-key') key: string | undefined,
    @Headers('x-idempotency-key') legacyKey: string | undefined,
    @Body() dto: dtos.IctIntegrationChangeProposeDto,
  ): Promise<dtos.IctIntegrationChangeResponseDto> {
    requireIctIdempotencyKey(key, legacyKey);
    return this.changes.propose(requireIctAdminScope(req), dto);
  }

  @Post(':id/review')
  @HttpCode(200)
  @IctReleaseOperation(ADMIN)
  @RequireIctAdminCapability('ict.integration.review')
  @Throttle(FIVE_PER_MINUTE)
  @ApiHeader(doc.IDEMPOTENCY_KEY_HEADER)
  @ApiOperation(doc.REVIEW_OPERATION)
  @ApiOkResponse(doc.CHANGE_OK)
  @ApiConflictResponse(doc.STATE_CONFLICT)
  @ApiUnprocessableEntityResponse(doc.REVIEW_UNPROCESSABLE)
  review(
    @Request() req: IctAdminScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') key: string | undefined,
    @Headers('x-idempotency-key') legacyKey: string | undefined,
    @Body() dto: dtos.IctIntegrationChangeReviewDto,
  ): Promise<dtos.IctIntegrationChangeResponseDto> {
    requireIctIdempotencyKey(key, legacyKey);
    return this.changes.review(requireIctAdminScope(req), id, dto);
  }

  @Post(':id/apply')
  @HttpCode(200)
  @IctReleaseOperation(ADMIN)
  @RequireIctAdminCapability('ict.integration.apply')
  @Throttle(FIVE_PER_MINUTE)
  @ApiHeader(doc.IDEMPOTENCY_KEY_HEADER)
  @ApiOperation(doc.APPLY_OPERATION)
  @ApiOkResponse(doc.CHANGE_OK)
  @ApiConflictResponse(doc.STATE_CONFLICT)
  @ApiUnprocessableEntityResponse(doc.APPLY_UNPROCESSABLE)
  apply(
    @Request() req: IctAdminScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') key: string | undefined,
    @Headers('x-idempotency-key') legacyKey: string | undefined,
    @Body() dto: dtos.IctIntegrationChangeApplyDto,
  ): Promise<dtos.IctIntegrationChangeResponseDto> {
    requireIctIdempotencyKey(key, legacyKey);
    return this.applier.apply(requireIctAdminScope(req), id, dto);
  }
}
