/**
 * BPB-API-REPLAY FR-010 / US-56.2 — reconciliation identity reads.
 *
 * GET  /api-replay/intents/:intentId         state of one intent (state only)
 * GET  /api-replay/effects/indeterminate     keyset page, at most 100
 * POST /api-replay/effects/:effectId/reconcile  status reconciliation, never initiation
 *
 * Tenant comes from the JWT and the school scope from the route-authorizing
 * role rows; capabilities are deny-by-default (OWNER-GRANT-001 undecided).
 */
import {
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
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { requireActorId } from '../require-actor-id';
import { requireTenantId } from '../require-tenant-id';
import { requestSchoolScope } from '../guards/school-scoped-resource.guards';
import {
  ApiReplayReconciliationService,
  type ApiReplayCaller,
} from './api-replay-reconciliation.service';
import {
  ApiReplayIndeterminateListQueryDto,
  ApiReplayIndeterminatePageDto,
  ApiReplayIntentStatusDto,
  ApiReplayReconcileResultDto,
} from './dto/api-replay-reconciliation.dto';

function caller(req: RoleScopedRequest): ApiReplayCaller {
  return {
    // INV-TENANCY-012: a missing tenant is refused (403), never coerced to ''.
    tenantId: requireTenantId(req.tenantId ?? req.user?.tenant_id),
    actorId: requireActorId(req.user?.sub),
    roles: req.authorizedRoles ?? [],
    scope: requestSchoolScope(req),
  };
}

@ApiTags('API Replay')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'IDEMPOTENCY.RECONCILIATION.DENIED' })
@Controller('api-replay')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL)
export class ApiReplayReconciliationController {
  constructor(private readonly service: ApiReplayReconciliationService) {}

  @Get('intents/:intentId')
  @ApiOperation({
    summary: 'Read the state of one intent by its reconciliation identity',
  })
  @ApiParam({ name: 'intentId', format: 'uuid' })
  @ApiOkResponse({ type: ApiReplayIntentStatusDto })
  intentStatus(
    @Param('intentId', ParseUUIDPipe) intentId: string,
    @Req() req: RoleScopedRequest,
  ): Promise<ApiReplayIntentStatusDto> {
    return this.service.intentStatus(caller(req), intentId);
  }

  @Get('effects/indeterminate')
  @ApiOperation({ summary: 'List external effects awaiting reconciliation' })
  @ApiOkResponse({ type: ApiReplayIndeterminatePageDto })
  listIndeterminate(
    @Query() query: ApiReplayIndeterminateListQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<ApiReplayIndeterminatePageDto> {
    return this.service.listIndeterminate(caller(req), query);
  }

  @Post('effects/:effectId/reconcile')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Reconcile one indeterminate effect by authenticated provider status',
  })
  @ApiParam({ name: 'effectId', format: 'uuid' })
  @ApiOkResponse({ type: ApiReplayReconcileResultDto })
  reconcile(
    @Param('effectId', ParseUUIDPipe) effectId: string,
    @Req() req: RoleScopedRequest,
  ): Promise<ApiReplayReconcileResultDto> {
    return this.service.reconcile(caller(req), effectId);
  }
}
