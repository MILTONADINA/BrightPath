import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { ApproverPathSchoolGuard } from '../approver-grants/approver-path-school.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { DurableMutation } from '../common/durable-process/durable-mutation.decorator';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  GrantSchoolCapabilityDto,
  SchoolCapabilityGrantDto,
  WithdrawSchoolCapabilityDto,
} from './dto/school-capability-grants.dto';
import { SchoolCapabilityGrantsService } from './school-capability-grants.service';

const WRITE_LIMIT = { long: { limit: 20, ttl: 60_000 } };

/**
 * A school administrator grants and withdraws named capabilities of the school
 * (feature 30 FR-086). A release runtime refuses both until a signed manifest
 * for the school in the path lists them.
 */
@ApiTags('Access - School capability grants')
@ApiBearerAuth('supabase-jwt')
@Controller('access/schools/:organizationId/capabilities')
@UseGuards(SupabaseGuard, ApproverPathSchoolGuard)
export class SchoolCapabilityGrantsController {
  constructor(private readonly grants: SchoolCapabilityGrantsService) {}

  @Post()
  @UseGuards(RecentReauthGuard)
  @DurableMutation('access.school_capability.issue')
  @Throttle(WRITE_LIMIT)
  @ApiOperation({ summary: 'Grant one named capability to a school member' })
  @ProjectedResponse(SchoolCapabilityGrantDto, { created: true })
  grant(
    @Req() req: Request & AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: GrantSchoolCapabilityDto,
  ) {
    return this.grants.grant(req, organizationId, dto);
  }

  @Post(':id/withdrawals')
  @UseGuards(RecentReauthGuard)
  @DurableMutation('access.school_capability.withdraw')
  @Throttle(WRITE_LIMIT)
  @ApiOperation({
    summary: 'End a capability grant by appending its withdrawal',
  })
  @ProjectedResponse(SchoolCapabilityGrantDto, { created: true })
  withdraw(
    @Req() req: Request & AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: WithdrawSchoolCapabilityDto,
  ) {
    return this.grants.withdraw(req, organizationId, id, dto);
  }
}
