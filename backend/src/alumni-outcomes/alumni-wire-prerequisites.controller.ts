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
import { ProjectedResponse } from '../common/validation/response-projection';
import { ALUMNI_OUTCOMES_CAPABILITIES as CAP } from '../common/capabilities/alumni-outcomes.capabilities';
import {
  AlumniOutcomesActivationGuard,
  AlumniOutcomesOperation,
} from './alumni-outcomes-activation.guard';
import { resolveAlumniOutcomesContext } from './alumni-outcomes-scope.helper';
import { AlumniWirePrerequisitesService } from './alumni-wire-prerequisites.service';
import {
  AlumniWirePrerequisiteDraftDto,
  AlumniWirePrerequisiteDraftResultDto,
  AlumniWirePrerequisiteListQueryDto,
  AlumniWirePrerequisitePageDto,
  AlumniWirePrerequisitePublishDto,
  AlumniWirePrerequisitePublishResultDto,
} from './dto/alumni-outcomes-wire-prerequisite.dto';

/**
 * FR-018 wire prerequisite routes. Draft and publish share the wire capability;
 * what separates the two people is the school-named approver check.
 */
@ApiTags('Alumni Outcomes')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED or not found' })
@Controller('alumni/international/wire-prerequisites')
@UseGuards(SupabaseGuard, RolesGuard, AlumniOutcomesActivationGuard)
export class AlumniWirePrerequisitesController {
  constructor(private readonly prerequisites: AlumniWirePrerequisitesService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AlumniOutcomesOperation({
    row: 'BP-BLUEPRINT-0730-001',
    capability: CAP.WIRE_RECONCILE_READ,
  })
  @ApiOperation({ summary: 'Wire prerequisite drafts and published versions' })
  @ProjectedResponse(AlumniWirePrerequisitePageDto)
  list(
    @Query() query: AlumniWirePrerequisiteListQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniWirePrerequisitePageDto> {
    const ctx = resolveAlumniOutcomesContext(req, query.organization_id);
    return this.prerequisites.list(ctx, query);
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AlumniOutcomesOperation({
    row: 'BP-BLUEPRINT-0730-001',
    capability: CAP.WIRE_INITIATE,
  })
  @ApiOperation({ summary: 'Draft a wire prerequisite (no authority yet)' })
  @ProjectedResponse(AlumniWirePrerequisiteDraftResultDto, { created: true })
  draft(
    @Body() dto: AlumniWirePrerequisiteDraftDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniWirePrerequisiteDraftResultDto> {
    const ctx = resolveAlumniOutcomesContext(req, dto.organization_id);
    return this.prerequisites.draft(ctx, dto);
  }

  @Post(':id/publish')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AlumniOutcomesOperation({
    row: 'BP-BLUEPRINT-0730-001',
    capability: CAP.WIRE_INITIATE,
  })
  @ApiOperation({
    summary: 'A different school-named approver publishes the exact draft',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ProjectedResponse(AlumniWirePrerequisitePublishResultDto, { created: true })
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AlumniWirePrerequisitePublishDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniWirePrerequisitePublishResultDto> {
    const ctx = resolveAlumniOutcomesContext(req, dto.organization_id);
    return this.prerequisites.publish(ctx, id);
  }
}
