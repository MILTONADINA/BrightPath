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
  ApiCreatedResponse,
  ApiOkResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ALUMNI_OUTCOMES_CAPABILITIES as CAP } from '../common/capabilities/alumni-outcomes.capabilities';
import {
  AlumniOutcomesActivationGuard,
  AlumniOutcomesOperation,
} from './alumni-outcomes-activation.guard';
import { resolveAlumniOutcomesContext } from './alumni-outcomes-scope.helper';
import { AlumniJourneysService } from './alumni-journeys.service';
import { AlumniWiresService } from './alumni-wires.service';
import { AlumniOutcomesChapterListQueryDto } from './dto/alumni-outcomes-geography.dto';
import {
  AlumniOutcomesInitiateWireDto,
  AlumniOutcomesWireReconcileQueryDto,
} from './dto/alumni-outcomes-wire.dto';
import {
  AlumniOutcomesJourneyPageDto,
  AlumniOutcomesWireAttemptDto,
} from './dto/alumni-outcomes-response.dto';

/**
 * Journey evidence (reviewer) and international wire routes. Static paths
 * register before AlumniController's `/alumni/:id` (AlumniOutcomesModule is
 * imported ahead of AlumniModule).
 */
@ApiTags('Alumni Outcomes')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED or not found' })
@Controller('alumni')
@UseGuards(SupabaseGuard, RolesGuard, AlumniOutcomesActivationGuard)
export class AlumniInternationalController {
  constructor(
    private readonly journeys: AlumniJourneysService,
    private readonly wires: AlumniWiresService,
  ) {}

  @Get('journeys')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AlumniOutcomesOperation({
    row: 'BP-BLUEPRINT-0729-001',
    capability: CAP.JOURNEY_EVIDENCE_READ,
  })
  @ApiOperation({
    summary:
      'Journey evidence records with effective mode and supported claims',
  })
  @ApiOkResponse({ type: AlumniOutcomesJourneyPageDto })
  listJourneys(
    @Query() query: AlumniOutcomesChapterListQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniOutcomesJourneyPageDto> {
    const ctx = resolveAlumniOutcomesContext(req, query.organization_id);
    return this.journeys.list(ctx, query);
  }

  @Post('international/wires')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AlumniOutcomesOperation({
    row: 'BP-BLUEPRINT-0730-001',
    capability: CAP.WIRE_INITIATE,
  })
  @ApiOperation({
    summary:
      'Initiate an international wire (disabled; denies on any missing prerequisite)',
  })
  @ApiCreatedResponse({
    type: AlumniOutcomesWireAttemptDto,
    description:
      'Only a prior non-denied attempt; a denied attempt answers ALUMNI_WIRE_PREREQUISITE_MISSING',
  })
  initiateWire(
    @Body() dto: AlumniOutcomesInitiateWireDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniOutcomesWireAttemptDto> {
    const ctx = resolveAlumniOutcomesContext(req, dto.organization_id);
    return this.wires.initiate(ctx, dto);
  }

  @Get('international/wires/:intentId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AlumniOutcomesOperation({
    row: 'BP-BLUEPRINT-0730-001',
    capability: CAP.WIRE_RECONCILE_READ,
  })
  @ApiOperation({ summary: 'Reconciliation read for a prior wire attempt' })
  @ApiParam({ name: 'intentId', format: 'uuid' })
  @ApiOkResponse({ type: AlumniOutcomesWireAttemptDto })
  reconcileWire(
    @Param('intentId', ParseUUIDPipe) intentId: string,
    @Query() query: AlumniOutcomesWireReconcileQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniOutcomesWireAttemptDto> {
    const ctx = resolveAlumniOutcomesContext(req, query.organization_id);
    return this.wires.reconcile(ctx, intentId);
  }
}
