import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { EmploymentCaseWorkspaceService } from './employment-case-workspace.service';
import {
  EmploymentCaseEvidencePageDto,
  EmploymentCaseStatusPageDto,
  EmploymentCaseWorkspaceDto,
  EmploymentCaseWorkspacePageQueryDto,
} from './dto/employment-case-workspace.dto';

/**
 * feature-16 FR-020 case reads. These routes are deliberately NOT role-gated: a role
 * label (ADMIN, PRINCIPAL, HR) never confers case access. The service authorizes each
 * read from the caller's current case role (or the derived subject / complainant
 * relationship) and answers 404 otherwise.
 */
@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class EmploymentCaseWorkspaceController {
  constructor(private readonly cases: EmploymentCaseWorkspaceService) {}

  @Get('employment-complaints/mine')
  @SkipRoles()
  @ApiOperation({
    summary: "The caller's own complaints: status only, at most 100 per page",
  })
  @ApiOkResponse({ type: EmploymentCaseStatusPageDto })
  @ApiResponse({ status: 400, description: 'Invalid pagination' })
  mine(
    @Query() query: EmploymentCaseWorkspacePageQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.cases.mine(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      query,
    );
  }

  @Get('employment-complaints/:id/workspace')
  @SkipRoles()
  @ApiOperation({
    summary:
      "Case workspace filtered by the caller's current case role; conflict-checked at read",
  })
  @ApiOkResponse({ type: EmploymentCaseWorkspaceDto })
  @ApiNotFoundResponse({
    description: 'No current case role, conflicted, or case not found',
  })
  workspace(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.cases.workspace(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Get('employment-complaints/:id/evidence')
  @SkipRoles()
  @ApiOperation({
    summary:
      "Evidence items on the caller's access list, keyset-paginated; the subject sees only items flagged disclosable",
  })
  @ApiOkResponse({ type: EmploymentCaseEvidencePageDto })
  @ApiResponse({ status: 400, description: 'Invalid pagination' })
  @ApiNotFoundResponse({
    description: 'No case role or subject relationship, or case not found',
  })
  evidence(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: EmploymentCaseWorkspacePageQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.cases.evidence(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      query,
    );
  }
}
