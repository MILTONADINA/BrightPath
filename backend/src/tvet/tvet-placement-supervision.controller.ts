import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiForbiddenResponse,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { AttestLogbookEntryDto } from './dto/logbook-attest.dto';
import {
  PlacementLogDisputeDto,
  PlacementLogDisputeResolutionDto,
  PlacementSupervisorAssignmentDto,
} from './dto/placement-supervision.dto';
import { ATTACHMENT_READ_ROLES } from './tvet-attachment-access';
import { ownerContext } from './tvet-attachments.helpers';
import {
  tvetOrganizationCaller,
  TvetOrganizationRequest,
} from './tvet-organization-scope.helper';
import { TvetPlacementSupervisionService } from './tvet-placement-supervision.service';
import * as Contract from './tvet-placement-response-contract.helper';
import type * as TvetRes from './dto/tvet-placement-route-response.dto';

type RoleAwareRequest = Request &
  TvetOrganizationRequest & { authorizedRoles?: string[] };

// Route door only: authority is the supervisor assignment or a capability grant.
const STAFF_DOOR = [...ATTACHMENT_READ_ROLES, UserRole.INSTRUCTOR] as const;

const context = (req: RoleAwareRequest) =>
  ownerContext({
    user: req.user,
    userRoles: req.authorizedRoles ?? req.userRoles,
    authorizedRoleRows: req.authorizedRoleRows,
  });

/** feature-92 FR-009: supervisor of record, supervisor attestation, disputes. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetPlacementSupervisionController {
  constructor(private readonly supervision: TvetPlacementSupervisionService) {}

  @Post('attachments/:id/supervisor')
  @Roles(...STAFF_DOOR)
  @Contract.ApiTvetSupervisorAssignmentCreated()
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: PlacementSupervisorAssignmentDto })
  assignSupervisor(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PlacementSupervisorAssignmentDto,
    @Req() req: RoleAwareRequest,
  ): Promise<TvetRes.TvetPlacementSupervisorAssignmentResponseDto> {
    return this.supervision.assignSupervisor(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
      tvetOrganizationCaller(req).organizationScope,
    );
  }

  @Post('logbook/:id/attest-supervisor')
  @Roles(...STAFF_DOOR)
  @Contract.ApiTvetSupervisorAttestationCreated()
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: AttestLogbookEntryDto })
  attestAsSupervisor(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AttestLogbookEntryDto,
    @Req() req: RoleAwareRequest,
  ): Promise<TvetRes.TvetLogbookAttestationResponseDto> {
    return this.supervision.attestAsSupervisor(id, context(req), dto);
  }

  @Post('logbook/:id/dispute')
  @Roles(UserRole.STUDENT, ...STAFF_DOOR)
  @Contract.ApiTvetLogDisputeCreated()
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: PlacementLogDisputeDto })
  raiseDispute(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PlacementLogDisputeDto,
    @Req() req: RoleAwareRequest,
  ): Promise<TvetRes.TvetPlacementLogDisputeResponseDto> {
    return this.supervision.raiseDispute(id, context(req), dto);
  }

  @Post('logbook-disputes/:disputeId/resolve')
  @Roles(...STAFF_DOOR)
  @Contract.ApiTvetLogDisputeResolutionCreated()
  @ApiParam({ name: 'disputeId', format: 'uuid' })
  @ApiBody({ type: PlacementLogDisputeResolutionDto })
  resolveDispute(
    @Param('disputeId', ParseUUIDPipe) disputeId: string,
    @Body() dto: PlacementLogDisputeResolutionDto,
    @Req() req: RoleAwareRequest,
  ): Promise<TvetRes.TvetPlacementLogDisputeResolutionResponseDto> {
    return this.supervision.resolveDispute(
      disputeId,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
      tvetOrganizationCaller(req).organizationScope,
    );
  }

  @Get('logbook/:id/claim-state')
  @Roles(UserRole.STUDENT, ...STAFF_DOOR)
  @Contract.ApiTvetLogClaimStateOk()
  @ApiParam({ name: 'id', format: 'uuid' })
  claimState(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleAwareRequest,
  ): Promise<TvetRes.TvetPlacementLogClaimStateResponseDto> {
    return this.supervision.claimState(id, context(req));
  }
}
