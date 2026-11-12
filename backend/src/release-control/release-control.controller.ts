import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { hasValidatedBffPrincipal } from '../auth/bff-request-intake.guard';
import { ReleaseControlRoute } from '../common/decorators/release-control-route.decorator';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { requestActorId } from '../common/request-identity';
import { ReleaseControlService } from './release-control.service';
import { ReleaseControlOperation, requireReleaseControlCapability } from './release-control-capability.helper';
import {
  ReleaseControlActivateDto,
  ReleaseControlAdmitManifestDto,
  ReleaseControlDisableResultDto,
  ReleaseControlEmergencyDisableDto,
  ReleaseControlReceiptDto,
  ReleaseControlReceiptPageDto,
  ReleaseControlReceiptQueryDto,
  ReleaseControlRollbackDto,
} from './dto/release-control.dto';

type OperatorRequest = {
  user?: { sub?: string | null; tenant_id?: string | null };
  authorizedRoles?: readonly string[];
};

/** Shared `short` tier (SECURITY_SPEC 1.2, FR-015): 5 per second. */
const SHORT_TIER = { short: { limit: 5, ttl: 1000 } };

/**
 * Feature 39 FR-015: operator-only release-control catalogue operations,
 * bound to the BFF session credential channel (ADR-007-A7). PLATFORM_ADMIN
 * only selects who may reach a route; each operation also needs its own
 * typed-offline capability (release-control-capability.helper.ts).
 */
@ApiTags('Release Control')
@ApiBearerAuth('supabase-jwt')
@ApiHeader({ name: 'Idempotency-Key', required: true })
@Controller('release-control')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
@SkipSubscription()
export class ReleaseControlController {
  constructor(private readonly service: ReleaseControlService) {}

  @Post('admissions')
  @HttpCode(200)
  @Throttle(SHORT_TIER)
  @ApiOperation({ summary: 'Validate and admit a signed release manifest (catalogue op release.control.admit)' })
  @ApiOkResponse({ type: ReleaseControlReceiptDto })
  @ApiConflictResponse({ description: 'Intent reused with different content.' })
  admit(@Req() req: OperatorRequest, @Body() dto: ReleaseControlAdmitManifestDto) {
    return this.service.admit(dto, operatorId(req, 'admit'));
  }

  @Post('activations')
  @HttpCode(200)
  @Throttle(SHORT_TIER)
  @ApiOperation({ summary: 'Activate an admitted manifest (release.control.activate); fails closed without the TCB' })
  @ApiOkResponse({ type: ReleaseControlReceiptDto })
  activate(@Req() req: OperatorRequest, @Body() dto: ReleaseControlActivateDto) {
    return this.service.activate(dto, operatorId(req, 'activate'));
  }

  @Post('rollbacks')
  @HttpCode(200)
  @Throttle(SHORT_TIER)
  @ApiOperation({ summary: 'Re-activate a previous compatible manifest (release.control.rollback)' })
  @ApiOkResponse({ type: ReleaseControlReceiptDto })
  rollback(@Req() req: OperatorRequest, @Body() dto: ReleaseControlRollbackDto) {
    return this.service.rollback(dto, operatorId(req, 'rollback'));
  }

  @Post('emergency-disable')
  @HttpCode(200)
  @ReleaseControlRoute()
  @Throttle(SHORT_TIER)
  @ApiOperation({ summary: 'Emergency disable (release.control.disable); pre-admitted local policy' })
  @ApiOkResponse({ type: ReleaseControlDisableResultDto })
  emergencyDisable(@Req() req: OperatorRequest, @Body() dto: ReleaseControlEmergencyDisableDto) {
    return this.service.emergencyDisable(dto, operatorId(req, 'emergencyDisable'));
  }

  @Get('receipts')
  @ReleaseControlRoute()
  @Throttle(SHORT_TIER)
  @ApiOperation({ summary: 'List redacted release-control receipts (keyset, max 100)' })
  @ApiOkResponse({ type: ReleaseControlReceiptPageDto })
  listReceipts(@Req() req: OperatorRequest, @Query() query: ReleaseControlReceiptQueryDto) {
    operatorId(req, 'listReceipts');
    return this.service.listReceipts(query);
  }
}

/**
 * ADR-007-A7: release control only through the BFF session channel; FR-015:
 * the role label never grants the operation, its capability does (deny by
 * default until OWNER-GRANT-001 is decided).
 */
function operatorId(req: OperatorRequest, operation: ReleaseControlOperation): string {
  if (!hasValidatedBffPrincipal(req)) {
    throw new ForbiddenException({
      code: 'AUTH.ROLE.INSUFFICIENT',
      message: 'Release control requires an operator BFF session.',
    });
  }
  requireReleaseControlCapability(req, operation);
  return requestActorId(req);
}
