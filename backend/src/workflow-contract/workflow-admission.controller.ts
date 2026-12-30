import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { WORKFLOW_CONTRACT_CAPABILITY_GRANTS } from '../common/capabilities/workflow-contract.capabilities';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import {
  WorkflowAdmissionsQueryDto,
  WorkflowAdmissionViewDto,
  WorkflowEntryAdmissionDto,
  WorkflowOutcomeDeclarationDto,
} from './dto/workflow-outcome-admission.dto';
import { WorkflowAdmissionPageView } from './dto/workflow-admission-response.dto';
import { WorkflowAdmissionService } from './workflow-admission.service';

/** OWNER-GRANT-001 is undecided: the grant lists are empty, so every caller is refused. */
const EVALUATE_ROLES =
  WORKFLOW_CONTRACT_CAPABILITY_GRANTS['workflow.outcome_admission.evaluate'];
const READ_ROLES =
  WORKFLOW_CONTRACT_CAPABILITY_GRANTS['workflow.outcome_admission.read'];

/**
 * Workflow-outcome admission (BP-BLUEPRINT-0464-001). A declaration is evaluated
 * against the approved atomic rows; the verdict is specification only and enables
 * nothing in any profile.
 */
@ApiTags('Workflow contract')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('workflow-contract/admissions')
@UseGuards(SupabaseGuard, RolesGuard)
export class WorkflowAdmissionController {
  constructor(private readonly admissions: WorkflowAdmissionService) {}

  @Post()
  @Roles(...EVALUATE_ROLES)
  @ApiOperation({
    summary:
      'Evaluate a workflow declaration for atomic-outcome admission (idempotent by intent_id)',
  })
  @ApiResponse({
    status: 201,
    description:
      'Evaluation recorded or replayed; a refusal names each unapproved element',
    type: WorkflowAdmissionViewDto,
  })
  @ApiResponse({
    status: 409,
    description: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  evaluate(
    @Req() req: RoleScopedRequest,
    @Body() dto: WorkflowOutcomeDeclarationDto,
  ) {
    return this.admissions.evaluateDeclaration(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      dto,
    );
  }

  @Post('entries')
  @Roles(...EVALUATE_ROLES)
  @ApiOperation({
    summary:
      'Evaluate the declaration a published contract entry makes (idempotent by intent_id)',
  })
  @ApiResponse({
    status: 201,
    description: 'Evaluation recorded or replayed',
    type: WorkflowAdmissionViewDto,
  })
  @ApiResponse({
    status: 409,
    description: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  @ApiResponse({
    status: 422,
    description: 'WORKFLOW.TRANSITION.UNKNOWN: no such published entry',
  })
  evaluateEntry(
    @Req() req: RoleScopedRequest,
    @Body() dto: WorkflowEntryAdmissionDto,
  ) {
    return this.admissions.evaluateEntry(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      dto,
    );
  }

  @Get()
  @Roles(...READ_ROLES)
  @ApiOperation({
    summary: 'List recorded admissions, newest first (max 100 per page)',
  })
  @ApiOkResponse({
    type: WorkflowAdmissionPageView,
    description: 'Cursor page of admissions',
  })
  list(
    @Req() req: RoleScopedRequest,
    @Query() query: WorkflowAdmissionsQueryDto,
  ) {
    return this.admissions.list(
      requestTenantId(req),
      requestRoleScope(req),
      query,
    );
  }
}
