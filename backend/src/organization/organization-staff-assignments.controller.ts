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
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { authorityActorOf } from '../common/capabilities/institution-model-authority.capabilities';
import { OrganizationStaffAssignmentsService } from './organization-staff-assignments.service';
import {
  InstitutionModelLeafPageQueryDto,
  InstitutionModelRevocationDto,
  InstitutionModelStaffAssignmentCreateDto,
  InstitutionModelStaffAssignmentDto,
  InstitutionModelStaffAssignmentPageDto,
} from './dto/organization-authority.dto';

/**
 * FR-010 staff-to-leaf assignments. Role labels authorize nothing here
 * (@SkipRoles keeps authentication): the service resolves the exact-leaf
 * capability grant, which is deny-by-default until OWNER-GRANT-001.
 */
@ApiTags('Organization authority')
@ApiBearerAuth('supabase-jwt')
@Controller('organization/staff-assignments')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class OrganizationStaffAssignmentsController {
  constructor(
    private readonly assignments: OrganizationStaffAssignmentsService,
  ) {}

  @Post()
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Same value as intent_id.',
  })
  @ApiOperation({
    summary:
      'Create one effective-dated staff-to-leaf assignment for one exact operation',
  })
  @ApiCreatedResponse({ type: InstitutionModelStaffAssignmentDto })
  @ApiBadRequestResponse({
    description:
      'Validation failed or effective_from is not before effective_to',
  })
  @ApiForbiddenResponse({
    description: 'The caller holds no exact-leaf grant for this operation',
  })
  @ApiNotFoundResponse({
    description: 'Leaf or staff member not found in tenant',
  })
  @ApiConflictResponse({
    description: 'Overlapping assignment, concurrent change or reused intent',
  })
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: InstitutionModelStaffAssignmentCreateDto,
  ) {
    return this.assignments.create(authorityActorOf(req), dto);
  }

  @Get()
  @ApiOperation({
    summary: 'List assignments of one authorized leaf (keyset, limit <= 100)',
  })
  @ApiOkResponse({ type: InstitutionModelStaffAssignmentPageDto })
  @ApiForbiddenResponse({ description: 'No exact-leaf read grant' })
  list(
    @Req() req: AuthenticatedRequest,
    @Query() query: InstitutionModelLeafPageQueryDto,
  ) {
    return this.assignments.list(authorityActorOf(req), query);
  }

  @Post(':id/revocation')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Same value as intent_id.',
  })
  @ApiOperation({
    summary:
      'Revoke an assignment; it stops permitting its operation at the next request',
  })
  @ApiCreatedResponse({ type: InstitutionModelStaffAssignmentDto })
  @ApiForbiddenResponse({ description: 'No exact-leaf revoke grant' })
  @ApiNotFoundResponse({ description: 'Assignment not found in that leaf' })
  @ApiConflictResponse({ description: 'Already revoked under another intent' })
  revoke(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InstitutionModelRevocationDto,
  ) {
    return this.assignments.revoke(authorityActorOf(req), id, dto);
  }
}
