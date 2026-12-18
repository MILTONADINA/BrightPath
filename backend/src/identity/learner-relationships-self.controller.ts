import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  IdentityGuardianSelfViewPageDto,
  IdentityGuardianSelfViewQueryDto,
} from './dto/identity-guardian-self-view.dto';
import { relationshipActorContext } from './learner-relationships-access.helper';
import { RelationshipReleaseGate } from './learner-relationships-release.guard';
import { readGuardianSelfView } from './learner-relationship-self-view.helper';
import {
  IdentityPayerObligationPageDto,
  IdentityPayerObligationQueryDto,
} from './dto/identity-payer-obligations.dto';
import { readPayerSelfObligations } from './learner-relationship-payer-self.helper';

/**
 * Feature 21 guardian/payer self-view ("The live learner set and purposes
 * only"). Server-derived: the route carries no parent or guardian id; the
 * principal, tenant and schools come from the verified session (FR-001,
 * FR-009). The release gate answers before any domain read (FR-005), and
 * only admitted purposes are disclosed. /parents/:parentId/* is not a
 * self-view and is unchanged here.
 */
@ApiTags('Identity')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({
  description: 'Operation disabled or not found (uniform)',
})
@Controller()
@UseGuards(SupabaseGuard, RolesGuard)
export class LearnerRelationshipsSelfController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly release: RelationshipReleaseGate = new RelationshipReleaseGate(),
  ) {}

  @Get('relationships/me/learners')
  @Roles(UserRole.PARENT)
  @ApiOperation({
    summary:
      'List my live learners and relationship purposes per school (keyset, at most 100)',
  })
  @ProjectedResponse(IdentityGuardianSelfViewPageDto)
  async myLearners(
    @Query() query: IdentityGuardianSelfViewQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<IdentityGuardianSelfViewPageDto> {
    this.release.any(req);
    return readGuardianSelfView(
      this.prisma,
      relationshipActorContext(req),
      this.release.admittedPurposes(req),
      query,
    );
  }

  /**
   * P3 step 5 (P-02): the payer's own delegated obligations. Authority is a
   * live payer relationship only; no guardian link, no ParentChildGuard.
   */
  @Get('relationships/me/obligations')
  @Roles(UserRole.PARENT)
  @ApiOperation({
    summary:
      'List my delegated payer obligations (live payer relationship only; keyset, at most 100)',
  })
  @ProjectedResponse(IdentityPayerObligationPageDto)
  async myObligations(
    @Query() query: IdentityPayerObligationQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<IdentityPayerObligationPageDto> {
    this.release.purpose('payer', req);
    return readPayerSelfObligations(
      this.prisma,
      relationshipActorContext(req),
      query,
    );
  }
}
