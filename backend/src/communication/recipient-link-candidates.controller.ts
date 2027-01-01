import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { Roles } from '../auth/roles.decorator';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  RecipientGuardianCandidateListDto,
  RecipientGuardianCandidateQueryDto,
  RecipientLearnerCandidatePageDto,
  RecipientLearnerCandidateQueryDto,
} from './dto/comm-recipient-link-candidate.dto';
import {
  RecipientLinkListPageDto,
  RecipientLinkListQueryDto,
} from './dto/comm-recipient-link-list.dto';
import { RecipientLinkCandidatesService } from './recipient-link-candidates.service';
import { RecipientLinkListService } from './recipient-link-list.service';
import { actingScope, scopeOf } from './recipient-link.controller';

/** features/feature-09 FR-015 (J009): the pickers of the recipient link screen. */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('communication/recipient-links')
@UseGuards(SupabaseGuard, RolesGuard)
export class RecipientLinkCandidatesController {
  constructor(
    private readonly candidates: RecipientLinkCandidatesService,
    private readonly links: RecipientLinkListService,
  ) {}

  @Get()
  @Roles()
  @AdmitsSchoolGrant('communication.dispatch')
  @ProjectedResponse(RecipientLinkListPageDto)
  @ApiOperation({ summary: "List a school's recipient links" })
  @ApiOkResponse({ type: RecipientLinkListPageDto })
  list(
    @Query() query: RecipientLinkListQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecipientLinkListPageDto> {
    return this.links.list(
      requireTenantId(req.user?.tenant_id),
      scopeOf(req),
      query,
    );
  }

  @Get('learner-candidates')
  @Roles()
  @AdmitsSchoolGrant('communication.dispatch')
  @ProjectedResponse(RecipientLearnerCandidatePageDto)
  @ApiOperation({ summary: 'List the learners a link may be made for' })
  @ApiOkResponse({ type: RecipientLearnerCandidatePageDto })
  learners(
    @Query() query: RecipientLearnerCandidateQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecipientLearnerCandidatePageDto> {
    return this.candidates.learners(
      requireTenantId(req.user?.tenant_id),
      actingScope(req, query.organization_id),
      query,
    );
  }

  @Get('guardian-candidates')
  @Roles()
  @AdmitsSchoolGrant('communication.dispatch')
  @ProjectedResponse(RecipientGuardianCandidateListDto)
  @ApiOperation({ summary: "List one learner's guardians to link" })
  @ApiOkResponse({ type: RecipientGuardianCandidateListDto })
  guardians(
    @Query() query: RecipientGuardianCandidateQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecipientGuardianCandidateListDto> {
    return this.candidates.guardians(
      requireTenantId(req.user?.tenant_id),
      scopeOf(req),
      query.learner_ref,
    );
  }
}
