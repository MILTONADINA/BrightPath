import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ParentsService } from './parents.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { AppRole } from '../auth/app-roles';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { RespondToConsentDto } from './dto/respond-to-consent.dto';
import { ParentGrantConsentDto } from './dto/grant-consent.dto';

/** Roles that bypass the parent-owns-own-data check */
const ADMIN_BYPASS_ROLES: readonly string[] = [
  UserRole.PLATFORM_ADMIN,
  UserRole.OWNER,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
];

/**
 * Parents Consents Controller (split from ParentsController)
 */
@ApiTags('Parents')
@ApiBearerAuth('supabase-jwt')
@Controller('parents')
@UseGuards(SupabaseGuard, RolesGuard)
export class ParentsConsentsController {
  constructor(
    private readonly parentsService: ParentsService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * SECURITY (IDOR): the admin bypass MUST be evaluated against the caller's
   * CURRENT-TENANT roles only. We consume the tenant-scoped `req.userRoles`
   * RolesGuard attaches instead of re-querying user_roles unscoped — the
   * latter let an admin role held in ANOTHER tenant trip the bypass and
   * read/mutate any parentId's minor-consent records in the current tenant.
   */
  private validateParentAccess(
    userId: string,
    parentId: string,
    tenantRoles: readonly AppRole[],
  ): void {
    const isAdmin = tenantRoles.some((r) => ADMIN_BYPASS_ROLES.includes(r));
    if (isAdmin) return;

    if (parentId !== userId) {
      throw new ForbiddenException('Parents can only access their own data');
    }
  }

  @Get(':parentId/consents')
  @ApiOperation({ summary: 'Get parental consents' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getConsents(
    @Req() req: AuthenticatedRequest,
    @Param('parentId', ParseUUIDPipe) parentId: string,
  ) {
    this.validateParentAccess(
      req.user?.sub ?? '',
      parentId,
      req.userRoles ?? [],
    );
    const tenantId = req.user?.tenant_id ?? '';
    return this.parentsService.getParentalConsents(tenantId, parentId);
  }

  @Post('consents/:consentId/respond')
  @ApiOperation({ summary: 'Respond to a consent request' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async respondToConsent(
    @Req() req: AuthenticatedRequest,
    @Param('consentId', ParseUUIDPipe) consentId: string,
    @Body() dto: RespondToConsentDto,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const consent = await this.prisma.parental_consents.findFirst({
      where: { id: consentId, tenant_id: tenantId },
      select: { parent_id: true },
    });
    if (!consent) {
      throw new NotFoundException('Consent record not found');
    }
    this.validateParentAccess(
      req.user?.sub ?? '',
      consent.parent_id ?? '',
      req.userRoles ?? [],
    );
    return this.parentsService.respondToConsent(
      tenantId,
      consentId,
      dto.response,
    );
  }

  @Get(':parentId/consent-records')
  @ApiOperation({ summary: 'Get consent records for a parent' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getConsentRecords(
    @Req() req: AuthenticatedRequest,
    @Param('parentId', ParseUUIDPipe) parentId: string,
  ) {
    this.validateParentAccess(
      req.user?.sub ?? '',
      parentId,
      req.userRoles ?? [],
    );
    const tenantId = req.user?.tenant_id ?? '';
    return this.parentsService.getConsentRecords(tenantId, parentId);
  }

  @Post(':parentId/consents/grant')
  @ApiOperation({ summary: 'Grant consent for a child' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async grantConsent(
    @Req() req: AuthenticatedRequest,
    @Param('parentId', ParseUUIDPipe) parentId: string,
    @Body() dto: ParentGrantConsentDto,
  ) {
    this.validateParentAccess(
      req.user?.sub ?? '',
      parentId,
      req.userRoles ?? [],
    );
    const tenantId = req.user?.tenant_id ?? '';
    return this.parentsService.grantConsent(
      tenantId,
      parentId,
      dto.studentId,
      dto.consentType,
      dto.granted,
    );
  }
}
