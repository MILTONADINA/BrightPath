import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
  NotFoundException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { ParentsService } from './parents.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { RespondToConsentDto } from './dto/respond-to-consent.dto';
import { ParentGrantConsentDto } from './dto/grant-consent.dto';
import {
  assertParentTargetOrganization,
  resolveParentReadOrganizationIds,
} from './parents-access-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { GuardianOwnReportCardConsent } from './report-card-consent-owner.interceptor';
import { requireActorId } from '../common/require-actor-id';
/** Parents Consents Controller (split from ParentsController) */
@ApiTags('Parents')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@GuardianOwnReportCardConsent()
@Controller('parents')
@UseGuards(SupabaseGuard, RolesGuard)
export class ParentsConsentsController {
  constructor(
    private readonly parentsService: ParentsService,
    private readonly prisma: PrismaService,
  ) {}
  @Get(':parentId/consents')
  @ApiOperation({ summary: 'Get parental consents' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getConsents(
    @Req() req: AuthenticatedRequest,
    @Param('parentId', ParseUUIDPipe) parentId: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const organizationIds = await resolveParentReadOrganizationIds(
      this.prisma,
      requireActorId(req.user?.sub),
      parentId,
      tenantId,
    );
    return this.parentsService.getParentalConsents(
      tenantId,
      parentId,
      organizationIds,
    );
  }
  @Post('consents/:consentId/respond')
  @ApiOperation({ summary: 'Respond to a consent request' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async respondToConsent(
    @Req() req: AuthenticatedRequest,
    @Param('consentId', ParseUUIDPipe) consentId: string,
    @Body() dto: RespondToConsentDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    const consent = await this.prisma.parental_consents.findFirst({
      where: { id: consentId, tenant_id: tenantId },
      select: {
        parent_id: true,
        students: { select: { organization_id: true } },
      },
    });
    if (!consent) {
      throw new NotFoundException('Consent record not found');
    }
    const organizationIds = await resolveParentReadOrganizationIds(
      this.prisma,
      actorId,
      consent.parent_id ?? '',
      tenantId,
    );
    assertParentTargetOrganization(
      organizationIds,
      consent.students.organization_id,
    );
    return this.parentsService.respondToConsent(
      tenantId,
      consentId,
      dto.response,
      organizationIds,
    );
  }
  @Get(':parentId/consent-records')
  @ApiOperation({ summary: 'Get consent records for a parent' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async getConsentRecords(
    @Req() req: AuthenticatedRequest,
    @Param('parentId', ParseUUIDPipe) parentId: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const organizationIds = await resolveParentReadOrganizationIds(
      this.prisma,
      requireActorId(req.user?.sub),
      parentId,
      tenantId,
    );
    return this.parentsService.getConsentRecords(
      tenantId,
      parentId,
      organizationIds,
    );
  }
  @Post(':parentId/consents/grant')
  @ApiOperation({ summary: 'Grant consent for a child' })
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  async grantConsent(
    @Req() req: AuthenticatedRequest,
    @Param('parentId', ParseUUIDPipe) parentId: string,
    @Body() dto: ParentGrantConsentDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const organizationIds = await resolveParentReadOrganizationIds(
      this.prisma,
      requireActorId(req.user?.sub),
      parentId,
      tenantId,
    );
    return this.parentsService.grantConsent(
      tenantId,
      parentId,
      dto.studentId,
      dto.consentType,
      dto.granted,
      organizationIds,
    );
  }
}
