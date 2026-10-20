import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { TransportOfficerStatsResponseDto } from './dto/transport-officer-stats-response.dto';
import { TransportNotFoundResponse } from './transport-client-error-response.swagger';
import { TransportBearerAuth } from './transport-tenant-controller.swagger';
import { TransportOfficerStatsService } from './transport-officer-stats.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';

/** Transport-officer dashboard aggregate stats. */
@ApiTags('Transport')
@TransportBearerAuth()
@Controller('transport')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportOfficerStatsController {
  constructor(private readonly service: TransportOfficerStatsService) {}

  @Get('officer-stats')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TRANSPORT_OFFICER,
  )
  @ApiOperation({ summary: 'Transport-officer dashboard headline counters' })
  @ApiOkResponse({ type: TransportOfficerStatsResponseDto })
  @ApiForbiddenResponse({
    description: 'The caller lacks a role allowed to read transport stats',
  })
  @TransportNotFoundResponse('Caller tenant')
  officerStats(@Req() req: AuthenticatedRequest) {
    return this.service.officerStats(requireActorId(req.user?.sub));
  }
}
