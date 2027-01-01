import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { ParentConsentBatchDto } from './dto/parent-consent-batch.dto';
import { ParentConsentPageQueryDto } from './dto/parent-consent-page-query.dto';
import { ParentsConsentsService } from './parents-consents.service';
import { resolveParentReadOrganizationIds } from './parents-access-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { GuardianOwnReportCardConsent } from './report-card-consent-owner.interceptor';

@ApiTags('Parents')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@GuardianOwnReportCardConsent()
@Controller('parents')
@UseGuards(SupabaseGuard, RolesGuard)
export class ParentsConsentBatchController {
  constructor(
    private readonly consents: ParentsConsentsService,
    private readonly prisma: PrismaService,
  ) {}

  @Post(':parentId/consents/grant-batch')
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Atomically save a complete consent preference form',
  })
  async grantBatch(
    @Req() req: AuthenticatedRequest,
    @Param('parentId', ParseUUIDPipe) parentId: string,
    @Body() dto: ParentConsentBatchDto,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    const scope = await resolveParentReadOrganizationIds(
      this.prisma,
      req.user.sub,
      parentId,
      tenantId,
    );
    return this.consents.grantConsentBatch(
      tenantId,
      parentId,
      dto.decisions,
      scope,
    );
  }

  @Get(':parentId/consent-record-pages')
  @Roles(UserRole.PARENT, UserRole.ADMIN)
  @ApiOperation({ summary: 'Stable page of legal consent records' })
  async page(
    @Req() req: AuthenticatedRequest,
    @Param('parentId', ParseUUIDPipe) parentId: string,
    @Query() query: ParentConsentPageQueryDto,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    const scope = await resolveParentReadOrganizationIds(
      this.prisma,
      req.user.sub,
      parentId,
      tenantId,
    );
    return this.consents.getConsentRecordPage(tenantId, parentId, query, scope);
  }
}
