import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ConsentsService } from './consents.service';
import {
  GrantConsentDto,
  RevokeConsentDto,
  BatchCheckConsentsDto,
} from './dto/consents.dto';
import { requireTenantId } from '../common/require-tenant-id';
import {
  AdmitsSchoolGrant,
  isAdmittedBySchoolGrant,
} from '../auth/role-grants/school-grant-door.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Consents Controller
 * Handles user consent management for GDPR compliance
 */
@ApiTags('Consents')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('consents')
@UseGuards(SupabaseGuard, RolesGuard)
// NOTE: @SkipRoles is applied per-handler below, NOT at the class level.
// A class-level @SkipRoles short-circuits RolesGuard before it ever reads a
// method-level @Roles (getAllAndOverride([handler, class]) returns the class
// value when the handler has no @SkipRoles), which would silently defeat the
// admin gate on batch-check. Keep self-service handlers @SkipRoles and leave
// privileged handlers (batch-check) gated by @Roles.
export class ConsentsController {
  constructor(private readonly consentsService: ConsentsService) {}

  /**
   * Check if user has opted in to a consent type
   */
  @Get('check')
  @SkipRoles() // Any authenticated user can check their own consent
  @ApiOperation({ summary: 'Check if user has opted in to a consent type' })
  async checkConsent(
    @Request() req: AuthenticatedRequest,
    @Query('type') consentType: string,
  ) {
    return this.consentsService.checkConsent(
      req.user.sub,
      requireTenantId(req.user.tenant_id),
      consentType,
    );
  }

  /**
   * Grant consent
   */
  @Post()
  @SkipRoles() // Any authenticated user can grant their own consent
  @ApiOperation({ summary: 'Grant consent' })
  async grantConsent(
    @Request() req: AuthenticatedRequest,
    @Body() data: GrantConsentDto,
  ) {
    return this.consentsService.grantConsent(
      req.user.sub,
      requireTenantId(req.user.tenant_id),
      data.type,
    );
  }

  /**
   * Revoke consent
   */
  @Post('revoke')
  @SkipRoles() // Any authenticated user can revoke their own consent
  @ApiOperation({ summary: 'Revoke consent' })
  async revokeConsent(
    @Request() req: AuthenticatedRequest,
    @Body() data: RevokeConsentDto,
  ) {
    // tenant_id enables the never-granted opt-out marker row (R76): revoking
    // with no active row INSERTs a revoked marker so the refusal is enforceable.
    return this.consentsService.revokeConsent(
      req.user.sub,
      requireTenantId(req.user.tenant_id),
      data.type,
    );
  }

  /**
   * Batch check consents for multiple users
   */
  @Post('batch-check')
  // SG-29/BDB-13: read-style POST (payload-carrying query) — 200, not 201.
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  // FR-020: a stored grant admits after the labels refuse (second factor).
  @AdmitsSchoolGrant('privacy.consent.batch_check')
  @ApiOperation({ summary: 'Batch check consents for multiple users' })
  async batchCheckConsents(
    @Request() req: AuthenticatedRequest & RoleScopedRequest,
    @Body() data: BatchCheckConsentsDto,
  ) {
    return this.consentsService.batchCheckConsents(
      data.userIds,
      data.type,
      requireTenantId(req.user.tenant_id),
      req.user.sub,
      isAdmittedBySchoolGrant(req)
        ? req.organizationScope?.organizationIds
        : undefined,
    );
  }
}
