import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import { requireTenantId } from '../common/require-tenant-id';
import {
  ContributionLinkGrantGuard,
  LINK_FINANCE_GRANT,
} from './alumni-finance-link-access.guard';
import { listLinkablePayments } from './alumni-finance-linkable.helper';
import {
  AlumniOecFlagGate,
  AlumniOecReleaseGuard,
} from './alumni-oec-release.guard';
import {
  LinkablePaymentPageView,
  LinkablePaymentQueryDto,
} from './dto/alumni-finance-linkable.dto';

/** J175: the paged picker of the link write, under the same stored grant. */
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
@AlumniOecFlagGate('alumni.fundalloc.enabled')
export class AlumniContributionLinkableController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('payments')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AdmitsSchoolGrant(LINK_FINANCE_GRANT)
  @Throttle({ medium: { limit: 30, ttl: 10_000 } })
  @ApiOperation({
    summary: 'Collected payments not yet linked (keyset, <=100)',
  })
  @ProjectedResponse(LinkablePaymentPageView)
  payments(
    @Query() query: LinkablePaymentQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return listLinkablePayments(
      this.prisma,
      requireTenantId(req.user?.tenant_id),
      query.organization_id,
      req.user?.sub,
      query,
    );
  }
}
