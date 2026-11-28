import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  SECURITY_AUDIT_CAPABILITIES,
  SECURITY_AUDIT_CAPABILITY_SOURCE,
  type SecurityAuditCapabilitySource,
} from '../common/capabilities/security-audit.capabilities';
import type { AuditExportManifest } from '../common/graph-security-audit-policy-helper';
import { AuditVerifyService } from './audit-verify.service';
import { writeAuditDisclosureReceipt } from './audit-disclosure.helper';
import {
  resolveSecurityAuditActor,
  type SecurityAuditRequest,
} from './security-audit-actor.helper';
import { SecurityAuditVerifyDto } from './dto/security-audit.dto';
import { AuditVerificationView } from './dto/security-audit-response.dto';

/**
 * FR-006 verification: a downloaded manifest against the live store and the
 * independently held checkpoint, or a bounded live range after a restore.
 * A failed verification answers 200 with the first break (sequence, class)
 * and never repairs; it is recorded and paged. Needs `audit.verify`
 * (deny-by-default) and is disabled in FIRST_SCHOOL_PORTAL_V1.
 */
@ApiTags('Audit')
@ApiBearerAuth('supabase-jwt')
@Controller('audit-logs/verify')
@UseGuards(SupabaseGuard, RolesGuard)
export class AuditVerifyController {
  constructor(
    private readonly verifier: AuditVerifyService,
    private readonly prisma: PrismaService,
    @Inject(SECURITY_AUDIT_CAPABILITY_SOURCE)
    private readonly capabilities: SecurityAuditCapabilitySource,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.OWNER,
    UserRole.PLATFORM_ADMIN,
  )
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Verify an export manifest or a live chain range' })
  @ApiResponse({
    status: 200,
    type: AuditVerificationView,
    description:
      '{ status: VERIFIED } or { status: BROKEN, sequence, break_class }',
  })
  @ApiResponse({
    status: 403,
    description: 'AUDIT.EXPORT.NOT_AUTHORIZED (identity-opaque)',
  })
  async verify(
    @Body() dto: SecurityAuditVerifyDto,
    @Req() req: SecurityAuditRequest,
  ) {
    const actor = await resolveSecurityAuditActor(
      this.prisma,
      this.capabilities,
      req,
      {
        operation: 'VERIFY',
        capability: SECURITY_AUDIT_CAPABILITIES.VERIFY,
        requestedTenantId: dto.tenant_id,
        route: 'POST /audit-logs/verify',
      },
    );
    await writeAuditDisclosureReceipt(this.prisma, {
      tenantId: actor.tenantId,
      actorId: actor.userId,
      support: actor.support,
      kind: 'VERIFY',
      route: 'POST /audit-logs/verify',
      grantId: actor.grantId,
      correlationId: actor.correlationId,
    });
    if (dto.manifest) {
      return this.verifier.verifyManifest(
        actor.tenantId,
        dto.manifest as unknown as AuditExportManifest,
      );
    }
    const from = dto.from_sequence ?? 1;
    return this.verifier.verifyLiveRange(
      actor.tenantId,
      from,
      dto.through_sequence ?? Number.MAX_SAFE_INTEGER,
    );
  }
}
