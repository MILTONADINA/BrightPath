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
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import {
  PlacementCaseListQueryDto,
  PlacementCaseOpenDto,
  PlacementCaseRouteDto,
} from './dto/placement-case.dto';
import { ATTACHMENT_READ_ROLES } from './tvet-attachment-access';
import {
  tvetOrganizationCaller,
  TvetOrganizationRequest,
} from './tvet-organization-scope.helper';
import { TvetPlacementCaseService } from './tvet-placement-case.service';
import * as docs from './tvet-placement-case.swagger';

type CaseRequest = Request & TvetOrganizationRequest;
const tenant = (req: CaseRequest) => requireTenantId(req.user?.tenant_id);
const actor = (req: CaseRequest) => requireActorId(req.user?.sub);
const scope = (req: CaseRequest) =>
  tvetOrganizationCaller(req).organizationScope;

/**
 * feature-92 FR-015 / FR-017: placement cases and their human recovery routes.
 * The role list is the route door only; authority is the placement.case.*
 * capability grant in the placement's school (deny by default).
 */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'Forbidden or capability ungranted (PLACEMENT.CAPABILITY.UNGRANTED)',
})
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetPlacementCaseController {
  constructor(private readonly cases: TvetPlacementCaseService) {}

  @Get('placement-cases/catalogue')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation(docs.CATALOGUE_OP)
  @ApiOkResponse(docs.CATALOGUE_OK)
  catalogue() {
    return this.cases.catalogue();
  }

  @Post('attachments/:id/cases')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation(docs.OPEN_OP)
  @ApiParam(docs.OPEN_PARAM)
  @ApiBody(docs.OPEN_BODY)
  @ApiCreatedResponse(docs.OPEN_CREATED)
  @ApiNotFoundResponse(docs.OPEN_NOT_FOUND)
  @ApiConflictResponse(docs.OPEN_CONFLICT)
  open(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PlacementCaseOpenDto,
    @Req() req: CaseRequest,
  ) {
    return this.cases.open(id, tenant(req), actor(req), dto, scope(req));
  }

  @AdmitsSchoolGrant('placement.case.read')
  @Get('attachments/:id/cases')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation(docs.LIST_OP)
  @ApiParam(docs.LIST_PARAM)
  @ApiOkResponse(docs.LIST_OK)
  @ApiNotFoundResponse(docs.LIST_NOT_FOUND)
  list(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PlacementCaseListQueryDto,
    @Req() req: CaseRequest,
  ) {
    return this.cases.list(id, tenant(req), actor(req), query, scope(req));
  }

  @Get('placement-cases/:caseId')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation(docs.READ_OP)
  @ApiParam(docs.READ_PARAM)
  @ApiOkResponse(docs.READ_OK)
  @ApiNotFoundResponse(docs.READ_NOT_FOUND)
  read(
    @Param('caseId', ParseUUIDPipe) caseId: string,
    @Req() req: CaseRequest,
  ) {
    return this.cases.read(caseId, tenant(req), actor(req), scope(req));
  }

  @Post('placement-cases/:caseId/routes')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation(docs.ROUTE_OP)
  @ApiParam(docs.ROUTE_PARAM)
  @ApiBody(docs.ROUTE_BODY)
  @ApiCreatedResponse(docs.ROUTE_CREATED)
  @ApiNotFoundResponse(docs.ROUTE_NOT_FOUND)
  @ApiConflictResponse(docs.ROUTE_CONFLICT)
  route(
    @Param('caseId', ParseUUIDPipe) caseId: string,
    @Body() dto: PlacementCaseRouteDto,
    @Req() req: CaseRequest,
  ) {
    return this.cases.route(caseId, tenant(req), actor(req), dto, scope(req));
  }
}
