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
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  EntryProcedureDraftDto,
  EntryProcedureDraftPage,
  EntryProcedureDraftView,
  EntryProcedureInForceView,
  EntryProcedureVersionPage,
  GovernedPageQueryDto,
  GovernedPublicationDto,
  GovernedPublicationView,
} from './dto/security-governance.dto';
import { SecurityActorService } from './security-actor.service';
import { SecurityStepUpGuard } from './security-step-up.guard';
import { SecurityEntryProceduresService } from './security-entry-procedures.service';

/**
 * Visitor entry procedure versions (feature 33 FR-029). Capability and named
 * approver are checked in the service; both refuse until a source is bound.
 */
@ApiTags('SecurityOps')
@ApiBearerAuth('supabase-jwt')
@Controller('security-ops/entry-procedures')
@UseGuards(SupabaseGuard)
export class SecurityEntryProceduresController {
  constructor(
    private readonly actors: SecurityActorService,
    private readonly procedures: SecurityEntryProceduresService,
  ) {}

  @Post('drafts')
  // Replayed by the service's own intent, after the live authority read.
  @SkipIdempotency()
  @ProjectResponseOnto(EntryProcedureDraftView)
  @ApiOperation({ summary: 'Draft a visitor entry procedure version' })
  @ApiResponse({ status: 201, type: EntryProcedureDraftView })
  @ApiResponse({ status: 403, description: 'Capability required' })
  async draft(
    @Body() dto: EntryProcedureDraftDto,
    @Request() req: ExpressRequest,
  ) {
    return this.procedures.draft(await this.actors.resolve(req.user), dto);
  }

  @Post('drafts/:draftId/publish')
  // Replayed by the service's own intent, after the live authority read.
  @SkipIdempotency()
  @UseGuards(SecurityStepUpGuard)
  @ProjectResponseOnto(GovernedPublicationView)
  @ApiOperation({ summary: 'Publish a draft as a named approver' })
  @ApiResponse({ status: 201, type: GovernedPublicationView })
  @ApiResponse({
    status: 403,
    description: 'Not a named approver, or the drafter',
  })
  @ApiResponse({ status: 409, description: 'Stale or already published' })
  async publish(
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: GovernedPublicationDto,
    @Request() req: ExpressRequest,
  ) {
    return this.procedures.publish(
      await this.actors.resolve(req.user),
      draftId,
      dto,
    );
  }

  @Get('drafts')
  @ProjectResponseOnto(EntryProcedureDraftPage)
  @ApiOperation({ summary: "List the school's procedure drafts" })
  @ApiResponse({ status: 200, type: EntryProcedureDraftPage })
  async drafts(
    @Query() query: GovernedPageQueryDto,
    @Request() req: ExpressRequest,
  ) {
    return this.procedures.listDrafts(
      await this.actors.resolve(req.user),
      query,
    );
  }

  @Get('versions')
  @ProjectResponseOnto(EntryProcedureVersionPage)
  @ApiOperation({ summary: "List the school's published procedure versions" })
  @ApiResponse({ status: 200, type: EntryProcedureVersionPage })
  async versions(
    @Query() query: GovernedPageQueryDto,
    @Request() req: ExpressRequest,
  ) {
    return this.procedures.listVersions(
      await this.actors.resolve(req.user),
      query,
    );
  }

  @Get('in-force')
  @ProjectResponseOnto(EntryProcedureInForceView)
  @ApiOperation({ summary: 'The procedure the visitor register uses now' })
  @ApiResponse({ status: 200, type: EntryProcedureInForceView })
  async inForce(@Request() req: ExpressRequest) {
    return this.procedures.inForce(await this.actors.resolve(req.user));
  }
}
