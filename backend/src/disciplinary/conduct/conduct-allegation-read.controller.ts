import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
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
import { DISCIPLINE_READ_ROLES } from '../disciplinary-access';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';
import { ConductAllegationReadService } from './conduct-allegation-read.service';
import { CONDUCT_READ_THROTTLE } from './conduct-throttle';
import { ConductAllegationReadView } from '../dto/conduct-response.dto';

/**
 * FR-021 / FR-008: reads one conduct allegation under minimum disclosure. The
 * learner status and allegation id are always returned; every other partition
 * is returned only with an exact current purpose grant held by the caller.
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('disciplinary/allegations')
@UseGuards(SupabaseGuard, RolesGuard)
export class ConductAllegationReadController {
  constructor(private readonly reads: ConductAllegationReadService) {}

  @Get(':id')
  @Throttle(CONDUCT_READ_THROTTLE)
  @Roles(...DISCIPLINE_READ_ROLES)
  @ApiOperation({
    summary: 'Read a conduct allegation under purpose-grant minimum disclosure',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: ConductAllegationReadView,
    description: 'Granted partitions only',
  })
  @ApiResponse({ status: 404, description: 'Allegation not found' })
  readAllegation(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const principalId = requireActorId(req.user?.sub);
    return this.reads.readAllegation(tenantId, principalId, id);
  }
}
