import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Req,
  HttpCode,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Request } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiGoneResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SecurityVisitorsWriteService } from './security-visitors-write.service';
import { SecurityOnpremService } from './security-onprem.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  RequireSecurityCapability,
  SecurityOperationsCapabilityGuard,
} from '../security-ops/security-operations-capability.guard';
import { CheckInVisitorDto } from './dto/security-extras.dto';
import { ListVisitorsDto } from './dto/security-onprem.dto';
import { SecurityOpsLegacyVisitorLogDto } from './dto/security-visitor-logs.dto';
import { requireActorId } from '../common/require-actor-id';

const sub = (req: Request) =>
  requireActorId((req.user as { sub?: string })?.sub);
/** Fail-closed principal for the school-scoped reads (401 with no actor). */
const principal = (req: Request) => ({
  sub: sub(req),
  tenant_id: (req.user as { tenant_id?: string } | undefined)?.tenant_id,
});

const RETIRED =
  'SECURITY.VISITOR.LEGACY_WRITE_RETIRED: the legacy visitor log is read-only; use /security-ops/visitor-entries';

/**
 * Legacy visitor-log routes (feature 33 FR-007, FR-013, FR-014, FR-015).
 *
 * Every route needs the `security.visitor.record` capability; a role label,
 * or the round / incident / work-order capability, never opens them. Grants
 * are deny-by-default (OWNER-GRANT-001). Reads are minimised and scoped to the
 * caller's tenant and leaf school; the writes are retired (the legacy table
 * cannot keep append-only history), so `/security-ops/visitor-entries` is the
 * only visitor writer. The static `check-in` and `current` routes are declared
 * before any `:visitorLogId` route.
 */
@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'SECURITY.CAPABILITY.REQUIRED or SECURITY.SCOPE.SCHOOL_REQUIRED',
})
@Controller('security')
@UseGuards(SupabaseGuard, SecurityOperationsCapabilityGuard)
export class SecurityVisitorsController {
  constructor(
    private readonly service: SecurityVisitorsWriteService,
    private readonly onprem: SecurityOnpremService,
  ) {}

  @Get('visitors')
  @RequireSecurityCapability('security.visitor.record')
  @ApiOperation({
    summary:
      "List the caller's school legacy visitor logs (minimised, at most 100)",
    // INV-CONTRACT-032: keep the released operationId (generated clients name methods from it)
    operationId: 'SecurityOnpremController_getVisitors',
  })
  @ApiOkResponse({ type: SecurityOpsLegacyVisitorLogDto, isArray: true })
  getVisitors(@Req() req: Request, @Query() q: ListVisitorsDto) {
    return this.onprem.listVisitors(principal(req), q.search, q.limit ?? 50);
  }

  @Get('visitors/current')
  @RequireSecurityCapability('security.visitor.record')
  @ApiOperation({
    summary:
      "List the caller's school legacy visitors still checked in (minimised)",
    // INV-CONTRACT-032: keep the released operationId (generated clients name methods from it)
    operationId: 'SecurityOnpremController_getCurrentVisitors',
  })
  @ApiOkResponse({ type: SecurityOpsLegacyVisitorLogDto, isArray: true })
  getCurrentVisitors(@Req() req: Request) {
    return this.onprem.listCurrentVisitors(principal(req));
  }

  @Post('visitors/check-in')
  @HttpCode(201)
  @RequireSecurityCapability('security.visitor.record')
  @ApiOperation({
    summary: 'Retired legacy check-in (always refused; collects nothing)',
  })
  @ApiCreatedResponse({
    type: SecurityOpsLegacyVisitorLogDto,
    description: 'Never returned while the legacy writer is retired',
  })
  @ApiGoneResponse({ description: RETIRED })
  checkIn(@Req() req: Request, @Body() dto: CheckInVisitorDto) {
    return this.service.checkIn(sub(req), dto);
  }

  @Post('visitors/:visitorLogId/check-out')
  @HttpCode(200)
  @RequireSecurityCapability('security.visitor.record')
  @ApiOperation({
    summary:
      'Retired legacy check-out (always refused; history is never rewritten)',
  })
  @ApiParam({ name: 'visitorLogId', format: 'uuid' })
  @ApiOkResponse({
    type: SecurityOpsLegacyVisitorLogDto,
    description: 'Never returned while the legacy writer is retired',
  })
  @ApiGoneResponse({ description: RETIRED })
  checkOut(
    @Req() req: Request,
    @Param('visitorLogId', ParseUUIDPipe) visitorLogId: string,
  ) {
    return this.service.checkOut(sub(req), visitorLogId);
  }
}
