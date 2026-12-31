import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request as ExpressRequest } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { reauthRequiredException } from '../auth/security-principal-threat.helper';
import { findRecentSessionReauthProof } from '../auth/session-reauth-proof.helper';
import { PrismaService } from '../prisma/prisma.service';
import { auditRefusedAuthority } from '../audit/integrity/denied-authority-fact.helper';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  RequireSecurityCapability,
  SecurityOperationsCapabilityGuard,
} from './security-operations-capability.guard';
import { SecurityActorService } from './security-actor.service';
import { SecurityWorkOrderTypeDraftsService } from './security-work-order-type-drafts.service';
import { GovernedPageQueryDto } from './dto/security-governance.dto';
import {
  WorkOrderTypeDraftDto,
  WorkOrderTypeDraftPage,
  WorkOrderTypeDraftPublishDto,
  WorkOrderTypeDraftView,
  WorkOrderTypePublished,
} from './dto/security-governed.dto';

/**
 * Work-order type drafts and their publication by another, appointed person
 * (feature 33 FR-017). The step-up is checked before anything is written.
 */
@ApiTags('SecurityOps')
@ApiBearerAuth('supabase-jwt')
@Controller('security-ops/work-order-types/drafts')
@UseGuards(SupabaseGuard, SecurityOperationsCapabilityGuard)
export class SecurityWorkOrderTypeDraftsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly actors: SecurityActorService,
    private readonly drafts: SecurityWorkOrderTypeDraftsService,
  ) {}

  @Post()
  @RequireSecurityCapability('facility.workorder.manage')
  @ApiOperation({ summary: 'Draft a version of a work-order type' })
  @ProjectedResponse(WorkOrderTypeDraftView, { created: true })
  @ApiResponse({ status: 409, description: 'Stale version or reused id' })
  async draft(
    @Body() dto: WorkOrderTypeDraftDto,
    @Request() req: ExpressRequest,
  ) {
    return this.drafts.draft(await this.actors.resolve(req.user), dto);
  }

  @Get()
  @RequireSecurityCapability('facility.workorder.manage')
  @ApiOperation({ summary: "Work-order type drafts of the caller's school" })
  @ProjectedResponse(WorkOrderTypeDraftPage)
  async list(
    @Query() query: GovernedPageQueryDto,
    @Request() req: ExpressRequest,
  ) {
    return this.drafts.list(await this.actors.resolve(req.user), query);
  }

  @Post(':draftId/publish')
  @RequireSecurityCapability('facility.workorder.manage')
  @ApiOperation({ summary: 'Publish the reviewed draft as its appointee' })
  @ProjectedResponse(WorkOrderTypePublished, { created: true })
  @ApiResponse({
    status: 403,
    description: 'Not appointed, author, or step-up',
  })
  @ApiResponse({ status: 409, description: 'The draft changed or is stale' })
  async publish(
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: WorkOrderTypeDraftPublishDto,
    @Request() req: ExpressRequest,
  ) {
    const actor = await this.actors.resolve(req.user);
    await this.requireStepUp(actor.tenantId, actor.userId, req.user);
    return auditRefusedAuthority(
      this.prisma,
      actor,
      'facility.workorder_type.publish',
      () => this.drafts.publish(actor, draftId, dto.intent_id),
    );
  }

  private async requireStepUp(
    tenantId: string,
    userId: string,
    user: ExpressRequest['user'],
  ): Promise<void> {
    const sessionId = (user as { sessionId?: string } | undefined)?.sessionId;
    const proof = sessionId
      ? await findRecentSessionReauthProof(this.prisma, {
          tenantId,
          userId,
          sessionId,
        })
      : null;
    // Nothing is written yet, so the client may retry the same intent.
    if (!proof)
      throw Object.assign(reauthRequiredException(), { provenNoEffect: true });
  }
}
