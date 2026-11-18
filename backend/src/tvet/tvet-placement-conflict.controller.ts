import {
  Body,
  Controller,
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
import { Roles } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { ATTACHMENT_MANAGE_ROLES } from './tvet-attachment-access';
import { DeclarePlacementConflictDto } from './dto/placement-conflict.dto';
import {
  tvetOrganizationCaller,
  TvetOrganizationRequest,
} from './tvet-organization-scope.helper';
import { TvetPlacementConflictService } from './tvet-placement-conflict.service';
import * as Contract from './tvet-placement-response-contract.helper';
import type * as TvetRes from './dto/tvet-placement-route-response.dto';

/** feature-92 FR-003: declared conflicts of interest for a placement. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetPlacementConflictController {
  constructor(private readonly conflicts: TvetPlacementConflictService) {}

  @Post('attachments/:id/conflict-declarations')
  @Roles(...ATTACHMENT_MANAGE_ROLES)
  @Contract.ApiTvetPlacementConflictCreated()
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: DeclarePlacementConflictDto })
  declareConflict(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DeclarePlacementConflictDto,
    @Req() req: Request,
  ): Promise<TvetRes.TvetPlacementConflictDeclarationResponseDto> {
    const caller = tvetOrganizationCaller(
      req as Request & TvetOrganizationRequest,
    );
    return this.conflicts.declareConflict(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
      caller.organizationScope,
    );
  }
}
