import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  SECURITY_AUDIT_CAPABILITIES,
  SECURITY_AUDIT_CAPABILITY_SOURCE,
  type SecurityAuditCapability,
  type SecurityAuditCapabilitySource,
} from '../common/capabilities/security-audit.capabilities';
import { AuditAccessGrantService } from './audit-access-grant.service';
import {
  auditCorrelationId,
  auditDisclosureDenied,
  auditPrincipalFromRequest,
  type AuditRequestLike,
} from './audit-disclosure.helper';
import {
  SecurityAuditApproveGrantDto,
  SecurityAuditRequestGrantDto,
} from './dto/security-audit.dto';
import { AuditAccessGrantView } from './dto/security-audit-response.dto';

/**
 * FR-010 exceptional support disclosure: request, second-person approval
 * and revoke. Request and approval are distinct capabilities (deny-by-default;
 * O-05-2 keeps BP-SUPPORT-EXCEPTIONAL-ACCESS-001 disabled, approver is the
 * platform owner, never the requesting operator). No payload is ever shown.
 */
@ApiTags('Audit')
@ApiBearerAuth('supabase-jwt')
@ApiResponse({
  status: 403,
  description: 'AUDIT.EXPORT.NOT_AUTHORIZED (identity-opaque)',
})
@Controller('audit-logs/access-grants')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
export class AuditAccessGrantsController {
  constructor(
    private readonly grants: AuditAccessGrantService,
    @Inject(SECURITY_AUDIT_CAPABILITY_SOURCE)
    private readonly capabilities: SecurityAuditCapabilitySource,
  ) {}

  private actor(req: AuditRequestLike, capability: SecurityAuditCapability) {
    const principal = auditPrincipalFromRequest(req);
    if (
      !principal.userId ||
      principal.impersonating ||
      !this.capabilities.holds(principal.roles, capability)
    ) {
      throw auditDisclosureDenied();
    }
    return { userId: principal.userId, correlationId: auditCorrelationId(req) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ long: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Request a time-limited exceptional disclosure grant',
  })
  @ApiResponse({
    status: 201,
    type: AuditAccessGrantView,
    description: 'Grant pending second-person approval',
  })
  @ApiResponse({ status: 409, description: 'AUDIT.INTENT.CONFLICT' })
  request(
    @Body() dto: SecurityAuditRequestGrantDto,
    @Req() req: AuditRequestLike,
  ) {
    const actor = this.actor(
      req,
      SECURITY_AUDIT_CAPABILITIES.EXCEPTIONAL_DISCLOSURE_REQUEST,
    );
    return this.grants.request(actor, dto);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Approve a grant (a second, distinct principal)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: AuditAccessGrantView,
    description: 'Grant active until its expiry',
  })
  @ApiResponse({ status: 404, description: 'AUDIT.GRANT.NOT_FOUND' })
  @ApiResponse({
    status: 422,
    description: 'AUDIT.GRANT.INVALID (self-approval, expired or revoked)',
  })
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SecurityAuditApproveGrantDto,
    @Req() req: AuditRequestLike,
  ) {
    const actor = this.actor(
      req,
      SECURITY_AUDIT_CAPABILITIES.EXCEPTIONAL_DISCLOSURE_APPROVE,
    );
    return this.grants.approve(actor, id, dto);
  }

  @Post(':id/revoke')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Revoke a grant; delivered bytes are not recalled' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: AuditAccessGrantView,
    description: 'Grant revoked',
  })
  @ApiResponse({ status: 404, description: 'AUDIT.GRANT.NOT_FOUND' })
  revoke(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SecurityAuditApproveGrantDto,
    @Req() req: AuditRequestLike,
  ) {
    const actor = this.actor(
      req,
      SECURITY_AUDIT_CAPABILITIES.EXCEPTIONAL_DISCLOSURE_APPROVE,
    );
    return this.grants.revoke(actor, id, dto.tenant_id);
  }
}
