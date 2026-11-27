import {
  Body,
  Controller,
  HttpCode,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SYNC_WRITE_ROLES } from '../auth/app-roles';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import {
  TypedOfflineOperationIntakeDto,
  TypedOfflineOperationResultDto,
} from './dto/typed-operation.dto';
import { TypedOperationIntakeService } from './typed-operation-intake.service';

/** Shared `short` tier (SECURITY_SPEC 1.2): 5 per second. */
const SHORT_TIER = { short: { limit: 5, ttl: 1000 } };

type IntakeRequest = AuthenticatedRequest & {
  organizationScope?: ActorOrganizationScope;
};

/**
 * Feature 39 FR-003 / FR-009: typed offline operation intake. Replaces
 * "sync any table": only generated, allowlisted typed records are accepted,
 * and the allowlist is empty until a journey feature registers a handler, so
 * every operation answers 404 RELEASE.OPERATION.DISABLED today. Registered in
 * SyncModule BEFORE SyncController so POST /sync/:table cannot shadow it.
 */
@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@Controller('sync')
@UseGuards(SupabaseGuard, RolesGuard)
// Staff-only floor, as for the other sync writes; a journey handler adds its
// own entitlement/relationship facts at effect time.
@Roles(...SYNC_WRITE_ROLES)
export class TypedOperationIntakeController {
  constructor(private readonly intakeService: TypedOperationIntakeService) {}

  @Post('operations')
  @HttpCode(200)
  @Throttle(SHORT_TIER)
  @ApiOperation({
    summary:
      'Submit one typed offline operation record (allowlisted catalogue operation only)',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description:
      'Must equal `<catalogue_operation_id>:<intent_id>` (bound idempotency key).',
  })
  @ApiOkResponse({
    type: TypedOfflineOperationResultDto,
    description: 'Effect applied or existing effect reconciled.',
  })
  @ApiBadRequestResponse({
    description:
      'Generic/arbitrary record, unbound key or invalid shape (VALIDATION.FIELD_INVALID).',
  })
  @ApiUnauthorizedResponse({ description: 'Unauthenticated.' })
  @ApiForbiddenResponse({
    description: 'Revoked at effect time (OPERATION.NOT_PERMITTED).',
  })
  @ApiNotFoundResponse({
    description:
      'RELEASE.OPERATION.DISABLED, or school/effect outside the caller scope.',
  })
  @ApiConflictResponse({
    description:
      'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST or a pending/indeterminate replay.',
  })
  @ApiServiceUnavailableResponse({
    description: 'RELEASE.AUTHORITY.UNAVAILABLE.',
  })
  submit(
    @Request() req: IntakeRequest,
    @Body() dto: TypedOfflineOperationIntakeDto,
  ): Promise<TypedOfflineOperationResultDto> {
    const header =
      req.headers?.['idempotency-key'] ?? req.headers?.['x-idempotency-key'];
    return this.intakeService.intake(dto, {
      tenant_id: requestTenantId(req),
      actor_user_id: requestActorId(req),
      roles: req.authorizedRoles ?? [],
      role_scope: requestRoleScope(req),
      idempotency_header: Array.isArray(header) ? header[0] : header,
    });
  }
}
