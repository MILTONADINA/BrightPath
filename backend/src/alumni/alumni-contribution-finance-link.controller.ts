import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuditService } from '../audit/audit.service';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { freeOnRefusal } from '../finance/restricted-fund-write.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  ALUMNI_CONTRIBUTION_WRITE_THROTTLE,
  contributionRouteContext,
} from './alumni-contribution-engagement.helper';
import {
  ContributionLinkGrantGuard,
  LINK_FINANCE_GRANT,
  linkRecheck,
} from './alumni-finance-link-access.guard';
import { linkFinanceContribution } from './alumni-finance-link.helper';
import {
  AlumniOecFlagGate,
  AlumniOecReleaseGuard,
} from './alumni-oec-release.guard';
import { LinkFinanceContributionDto } from './dto/alumni-contribution-model.dto';
import { AlumniContributionFinanceLinkResponseDto } from './dto/alumni-contribution-response.dto';

/**
 * J175 (feature 44 FR-005): link a collected payment to an alumni
 * contribution. A stored grant at the contribution's school admits; a role
 * label alone is refused by ContributionLinkGrantGuard.
 */
@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({
  description: 'RELEASE.OPERATION.DISABLED or out of scope',
})
@Controller('alumni/contributions/finance-links')
@UseGuards(
  SupabaseGuard,
  AlumniOecReleaseGuard,
  RolesGuard,
  ContributionLinkGrantGuard,
)
// Disabled until a signed profile enables the fund allocation it feeds.
@AlumniOecFlagGate('alumni.fundalloc.enabled')
export class AlumniContributionFinanceLinkController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AdmitsSchoolGrant(LINK_FINANCE_GRANT)
  @HttpCode(HttpStatus.CREATED)
  @Throttle(ALUMNI_CONTRIBUTION_WRITE_THROTTLE)
  @ApiOperation({
    summary:
      'Link a monetary contribution to one exact finance settlement (FR-005, US-44.3)',
  })
  @ApiConflictResponse({
    description: 'Already linked, or the intent was used for another link',
  })
  @ApiCreatedResponse({ type: AlumniContributionFinanceLinkResponseDto })
  linkFinance(
    @Body() body: LinkFinanceContributionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = contributionRouteContext(req);
    const sessionId = req.user?.sessionId ?? null;
    return freeOnRefusal(() =>
      linkFinanceContribution(
        {
          prisma: this.prisma,
          audit: this.audit,
          recheck: linkRecheck(
            ctx.tenantId,
            ctx.actorUserId as string,
            sessionId,
          ),
        },
        ctx,
        body,
      ),
    );
  }
}
