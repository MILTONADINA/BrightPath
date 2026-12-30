import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { rolesForEmploymentCapability as rolesFor } from '../common/capabilities/employment.capabilities';
import { NO_STAFF_ORGANIZATION_SCOPE } from './staff-organization-scope.helper';
import { EmploymentInvestigationService } from './employment-investigation.service';
import { EmploymentEvidenceService } from './employment-evidence.service';
import { EmploymentInvestigationCompletionService } from './employment-investigation-completion.service';
import {
  CompleteEmploymentInvestigationDto,
  EmploymentInvestigationCompletionRecordDto,
  OpenEmploymentInvestigationDto,
  RecordEvidenceItemDto,
} from './dto/employment-investigation.dto';
import {
  ApiEvidenceItemCreated,
  ApiInvestigationCreated,
} from './employment-investigation-docs.helper';

/**
 * feature-16 FR-011: open an investigation on a routed complaint and record attributable
 * evidence. The service enforces the conflict check and the assigned-investigator rule;
 * a role label alone never grants case access (FR-020).
 */
@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class EmploymentInvestigationController {
  constructor(
    private readonly investigations: EmploymentInvestigationService,
    private readonly evidence: EmploymentEvidenceService,
    private readonly completions: EmploymentInvestigationCompletionService,
  ) {}

  @Post('employment-complaints/:id/investigations')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Open an investigation on a routed complaint with a conflict-checked investigator; advances the case by one state and records no finding',
  })
  @ApiResponse({ status: 400, description: 'Invalid input or unknown record' })
  @ApiResponse({
    status: 403,
    description: 'Not scoped to the complaint school',
  })
  @ApiResponse({ status: 409, description: 'Intent id reuse conflict' })
  @ApiResponse({
    status: 422,
    description: 'Investigator is conflicted or the case is not routed',
  })
  @ApiInvestigationCreated()
  open(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: OpenEmploymentInvestigationDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.investigations.open(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      dto,
      requireActorId(req.user?.sub),
    );
  }

  @Post('employment-investigations/:id/evidence')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Record one attributable evidence, response or accommodation item; only the assigned investigator may record',
  })
  @ApiResponse({ status: 400, description: 'Invalid input or unknown record' })
  @ApiResponse({
    status: 403,
    description: 'Actor is not the assigned investigator',
  })
  @ApiResponse({ status: 409, description: 'Intent id reuse conflict' })
  @ApiEvidenceItemCreated()
  record(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordEvidenceItemDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.evidence.record(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      dto,
      requireActorId(req.user?.sub),
    );
  }

  @Post('employment-investigations/:id/completion')
  @HttpCode(200)
  @Roles(...rolesFor('employment.investigation.open'))
  @ApiOperation({
    summary:
      'Mark an investigation complete; only the assigned, conflict-checked investigator; creates no finding',
  })
  @ApiOkResponse({ type: EmploymentInvestigationCompletionRecordDto })
  @ApiNotFoundResponse({
    description: 'Not in scope or not the assigned investigator',
  })
  @ApiResponse({
    status: 409,
    description: 'Already completed or intent id reused',
  })
  @ApiResponse({ status: 422, description: 'Investigator is conflicted' })
  complete(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CompleteEmploymentInvestigationDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.completions.complete(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      dto,
      requireActorId(req.user?.sub),
    );
  }
}
