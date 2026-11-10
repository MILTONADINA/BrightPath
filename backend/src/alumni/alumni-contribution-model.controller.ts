import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';
import {
  AcceptContributionDto,
  CreateContributionOfferDto,
  LinkFinanceContributionDto,
} from './dto/alumni-contribution-model.dto';
import {
  offerContribution,
  UNCONFIGURED_CONTRIBUTION_PORTS,
} from './alumni-contribution-model.helper';
import {
  acceptInKindOffer,
  UNCONFIGURED_ACCEPTANCE_PORTS,
} from './alumni-contribution-acceptance.helper';
import {
  linkFinanceContribution,
  UNCONFIGURED_FINANCE_LINK_PORTS,
} from './alumni-finance-link.helper';

@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('alumni')
@UseGuards(SupabaseGuard, RolesGuard)
export class AlumniContributionModelController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Post(':alumniId/contribution-offers')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Record an in-kind or engagement contribution offer (OFFERED; never settled money)',
  })
  offer(
    @Param('alumniId', ParseUUIDPipe) alumniId: string,
    @Body() body: CreateContributionOfferDto,
    @Req() req: RoleScopedRequest,
  ) {
    return offerContribution(
      {
        prisma: this.prisma,
        audit: this.audit,
        ports: UNCONFIGURED_CONTRIBUTION_PORTS,
      },
      {
        tenantId: requireTenantId(req.user?.tenant_id),
        alumniId,
        // Same resolution as RolesGuard: `sub` (JWT) or the `userId` alias.
        actorUserId: req.user?.sub ?? req.user?.userId ?? null,
        scope: req.organizationScope,
      },
      body,
    );
  }

  @Post('contributions/:id/accept')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Version an in-kind acceptance under the approved valuation policy (US-44.4, FR-008)',
  })
  accept(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AcceptContributionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return acceptInKindOffer(
      {
        prisma: this.prisma,
        audit: this.audit,
        ports: UNCONFIGURED_ACCEPTANCE_PORTS,
      },
      {
        tenantId: requireTenantId(req.user?.tenant_id),
        actorUserId: req.user?.sub ?? req.user?.userId ?? null,
        scope: req.organizationScope,
      },
      id,
      body,
    );
  }

  @Post('contributions/finance-links')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Link a monetary contribution to one exact finance settlement (FR-005, US-44.3)',
  })
  linkFinance(
    @Body() body: LinkFinanceContributionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return linkFinanceContribution(
      {
        prisma: this.prisma,
        audit: this.audit,
        ports: UNCONFIGURED_FINANCE_LINK_PORTS,
      },
      {
        tenantId: requireTenantId(req.user?.tenant_id),
        actorUserId: req.user?.sub ?? req.user?.userId ?? null,
        scope: req.organizationScope,
      },
      body,
    );
  }
}
