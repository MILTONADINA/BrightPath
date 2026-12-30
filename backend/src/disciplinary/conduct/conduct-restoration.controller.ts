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
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles } from '../../auth/roles.decorator';
import {
  DISCIPLINE_MANAGE_ROLES,
  DISCIPLINE_READ_ROLES,
} from '../disciplinary-access';
import { RecordRestorationDto } from '../dto/conduct-restoration.dto';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';
import { ConductRestorationService } from './conduct-restoration.service';
import {
  CONDUCT_MUTATION_THROTTLE,
  CONDUCT_READ_THROTTLE,
} from './conduct-throttle';
import {
  ConductRestorationRecordView,
  ConductRestorationStatusView,
} from '../dto/conduct-response.dto';

/**
 * FR-013 / US-60.6: records a restoration after an overturned appeal decision
 * and reads the learner-facing restoration state. Tenant-scoped; the actor is
 * server-derived.
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class ConductRestorationController {
  constructor(private readonly restorations: ConductRestorationService) {}

  @Post('appeals/:id/restorations')
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({
    summary: 'Record the restoration of an overturned appeal decision',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: ConductRestorationRecordView,
    description: 'Restoration recorded or replayed',
  })
  @ApiResponse({ status: 404, description: 'Appeal not found' })
  @ApiResponse({
    status: 409,
    description: 'intent reused for another request, or already restored',
  })
  @ApiResponse({
    status: 422,
    description: 'Appeal decision is not an overturn',
  })
  recordRestoration(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordRestorationDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.restorations.record(tenantId, actorId, id, dto);
  }

  @Get('appeals/:id/restoration')
  @Throttle(CONDUCT_READ_THROTTLE)
  @Roles(...DISCIPLINE_READ_ROLES)
  @ApiOperation({ summary: 'Read the decision and restoration state' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: ConductRestorationStatusView,
    description: 'Decision and restoration state',
  })
  @ApiResponse({ status: 404, description: 'Appeal not found' })
  restorationStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.restorations.status(tenantId, actorId, id);
  }
}
