import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import {
  PlacementCaseCatalogueEntryDto,
  PlacementCaseListQueryDto,
  PlacementCaseListResponseDto,
  PlacementCaseOpenDto,
  PlacementCaseResponseDto,
  PlacementCaseRouteDto,
  PlacementCaseRouteResponseDto,
} from './dto/placement-case.dto';
import { ATTACHMENT_READ_ROLES } from './tvet-attachment-access';
import { tvetOrganizationCaller, TvetOrganizationRequest } from './tvet-organization-scope.helper';
import { TvetPlacementCaseService } from './tvet-placement-case.service';

type CaseRequest = Request & TvetOrganizationRequest;
const tenant = (req: CaseRequest) => requireTenantId(req.user?.tenant_id);
const actor = (req: CaseRequest) => requireActorId(req.user?.sub);
const scope = (req: CaseRequest) => tvetOrganizationCaller(req).organizationScope;

/**
 * feature-92 FR-015 / FR-017: placement cases and their human recovery routes.
 * The role list is the route door only; authority is the placement.case.*
 * capability grant in the placement's school (deny by default).
 */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden or capability ungranted (PLACEMENT.CAPABILITY.UNGRANTED)' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetPlacementCaseController {
  constructor(private readonly cases: TvetPlacementCaseService) {}

  @Get('placement-cases/catalogue')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation({ summary: 'The closed catalogue of placement cases: result or denial, signal, containment, recovery routes' })
  @ApiOkResponse({ type: [PlacementCaseCatalogueEntryDto] })
  catalogue() {
    return this.cases.catalogue();
  }

  @Post('attachments/:id/cases')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation({
    summary:
      'Record an explicit case state against a placement (capability placement.case.open; idempotent by intent_id; checks base_version). An unsafe_placement case suspends a running placement.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: PlacementCaseOpenDto })
  @ApiCreatedResponse({ type: PlacementCaseResponseDto })
  @ApiNotFoundResponse({ description: 'Attachment not found' })
  @ApiConflictResponse({
    description: 'WORKFLOW.VERSION.STALE, PLACEMENT.CASE.STATE_INVALID, PLACEMENT.CASE.ALREADY_OPEN or an intent reused with a different body',
  })
  open(@Param('id', ParseUUIDPipe) id: string, @Body() dto: PlacementCaseOpenDto, @Req() req: CaseRequest) {
    return this.cases.open(id, tenant(req), actor(req), dto, scope(req));
  }

  @Get('attachments/:id/cases')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation({ summary: 'Keyset page (max 100) of a placement cases (capability placement.case.read)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: PlacementCaseListResponseDto })
  @ApiNotFoundResponse({ description: 'Attachment not found' })
  list(@Param('id', ParseUUIDPipe) id: string, @Query() query: PlacementCaseListQueryDto, @Req() req: CaseRequest) {
    return this.cases.list(id, tenant(req), actor(req), query, scope(req));
  }

  @Get('placement-cases/:caseId')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation({ summary: 'One placement case with its route history (capability placement.case.read)' })
  @ApiParam({ name: 'caseId', format: 'uuid' })
  @ApiOkResponse({ type: PlacementCaseResponseDto })
  @ApiNotFoundResponse({ description: 'Placement case not found' })
  read(@Param('caseId', ParseUUIDPipe) caseId: string, @Req() req: CaseRequest) {
    return this.cases.read(caseId, tenant(req), actor(req), scope(req));
  }

  @Post('placement-cases/:caseId/routes')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation({
    summary:
      'Append the human-chosen recovery route of a case (capability placement.case.route; idempotent by intent_id; checks base_case_version). No route completes a placement.',
  })
  @ApiParam({ name: 'caseId', format: 'uuid' })
  @ApiBody({ type: PlacementCaseRouteDto })
  @ApiCreatedResponse({ type: PlacementCaseRouteResponseDto })
  @ApiNotFoundResponse({ description: 'Placement case not found' })
  @ApiConflictResponse({ description: 'WORKFLOW.VERSION.STALE, PLACEMENT.CASE.NOT_OPEN or an intent reused with a different body' })
  route(@Param('caseId', ParseUUIDPipe) caseId: string, @Body() dto: PlacementCaseRouteDto, @Req() req: CaseRequest) {
    return this.cases.route(caseId, tenant(req), actor(req), dto, scope(req));
  }
}
