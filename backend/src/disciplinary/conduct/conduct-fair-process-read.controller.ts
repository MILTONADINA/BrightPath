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
  ApiNotFoundResponse,
  ApiOkResponse,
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
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';
import { DISCIPLINE_READ_ROLES } from '../disciplinary-access';
import { ConductHearingFairProcessDto } from '../dto/conduct-case-list.dto';
import { ConductFairProcessReadService } from './conduct-fair-process-read.service';
import { CONDUCT_READ_THROTTLE } from './conduct-throttle';

/**
 * FR-010 / US-60.4: hearing fair-process status. The scheduler keeps Finalize
 * off and shows the reason until the enforcing gates would admit the hearing.
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@Controller('disciplinary/hearings')
@UseGuards(SupabaseGuard, RolesGuard)
export class ConductFairProcessReadController {
  constructor(private readonly fairProcess: ConductFairProcessReadService) {}

  @Get(':id/fair-process')
  @Roles(...DISCIPLINE_READ_ROLES)
  @Throttle(CONDUCT_READ_THROTTLE)
  @ApiOperation({
    summary: 'Read hearing fair-process receipts and finalize readiness',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiOkResponse({ type: ConductHearingFairProcessDto })
  @ApiForbiddenResponse({
    description: 'PURPOSE_NOT_GRANTED: no current allegation purpose grant',
  })
  @ApiNotFoundResponse({ description: 'Hearing not found' })
  @ApiResponse({ status: 429, description: 'Conduct read throttle' })
  readFairProcess(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const principalId = requireActorId(req.user?.sub);
    return this.fairProcess.readFairProcess(tenantId, principalId, id);
  }
}
