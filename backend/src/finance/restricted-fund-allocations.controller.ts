import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  ALUMNI_OEC_GRANT_RESOLVER,
  type AlumniOecGrantResolver,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  AlumniOecFlagGate,
  AlumniOecReleaseGuard,
} from '../alumni/alumni-oec-release.guard';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import {
  resolveFundActor,
  RestrictedFundStepUpGuard,
} from './restricted-fund-access.helper';
import {
  allocateToRestrictedFund,
  correctFundAllocation,
} from './restricted-fund-allocation.helper';
import {
  RestrictedFundAllocationCorrectionDto,
  RestrictedFundAllocationCreateDto,
  RestrictedFundAllocationIdParamDto,
} from './dto/restricted-fund-allocation.dto';
import { RestrictedFundAllocationView } from './dto/restricted-fund-allocation-response.dto';

/**
 * Feature 48 FR-005 / FR-006: restricted-fund allocation of settled money.
 * Separate from fee allocation; compiled but unadmitted until a signed profile
 * enables `alumni.fundalloc.enabled`.
 */
@ApiTags('Finance restricted funds')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({
  description: 'RELEASE.OPERATION.DISABLED or out of scope',
})
@ApiConflictResponse({
  description: 'FINANCE.FUND.HEADROOM_EXCEEDED or stale version',
})
@ApiUnprocessableEntityResponse({
  description: 'Wrong fund, purpose, currency or settlement',
})
@Controller('finance/fund-allocations')
@UseGuards(
  SupabaseGuard,
  RolesGuard,
  AlumniOecReleaseGuard,
  RestrictedFundStepUpGuard,
)
@AlumniOecFlagGate('alumni.fundalloc.enabled')
export class RestrictedFundAllocationsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(ALUMNI_OEC_GRANT_RESOLVER)
    private readonly grants: AlumniOecGrantResolver,
  ) {}

  @Post()
  @AdmitsSchoolGrant('finance.fund.allocate')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.BURSAR, UserRole.FINANCE)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Allocate a settled contribution to a restricted fund (finance.fund.allocate)',
  })
  @ApiResponse({
    status: 201,
    type: RestrictedFundAllocationView,
    description: 'Allocation appended',
  })
  async allocate(
    @Body() body: RestrictedFundAllocationCreateDto,
    @Req() req: RoleScopedRequest,
  ) {
    const actor = await resolveFundActor(
      req,
      body.organization_id,
      this.grants,
    );
    return allocateToRestrictedFund(
      { prisma: this.prisma, audit: this.audit },
      actor,
      body,
    );
  }

  @Post(':id/corrections')
  @AdmitsSchoolGrant('finance.fund.correct')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.BURSAR, UserRole.FINANCE)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Append a linked correction to an allocation (finance.fund.correct)',
  })
  @ApiResponse({
    status: 201,
    type: RestrictedFundAllocationView,
    description: 'Correction appended',
  })
  async correct(
    @Param() params: RestrictedFundAllocationIdParamDto,
    @Body() body: RestrictedFundAllocationCorrectionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const actor = await resolveFundActor(
      req,
      body.organization_id,
      this.grants,
    );
    return correctFundAllocation(
      { prisma: this.prisma, audit: this.audit },
      actor,
      params.id,
      body,
    );
  }
}
