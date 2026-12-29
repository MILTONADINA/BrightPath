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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { DurableMutation } from '../common/durable-process/durable-mutation.decorator';
import { ProjectedResponse } from '../common/validation/response-projection';
import { ApproverNominationsService } from './approver-nominations.service';
import { ApproverPathSchoolGuard } from './approver-path-school.guard';
import {
  ApproverNominationDto,
  ApproverNominationPageDto,
  ApproverNominationsQueryDto,
  NameApproverDto,
  WithdrawApproverDto,
} from './dto/approver-nominations.dto';

const WRITE_LIMIT = { long: { limit: 20, ttl: 60_000 } };

/** A school names and withdraws its own approvers (feature-30 FR-030, FR-032).
 * A release runtime refuses all three until a signed manifest for the school
 * in the path, which must be the session's school, lists them (FR-039).
 */
@ApiTags('Access - Named approvers')
@ApiBearerAuth('supabase-jwt')
@Controller('access/schools/:organizationId/approvers')
@UseGuards(SupabaseGuard, ApproverPathSchoolGuard)
export class ApproverNominationsController {
  constructor(private readonly nominations: ApproverNominationsService) {}

  @Get()
  @ApiOperation({ summary: "The school's named approvers, ended ones too" })
  @ProjectedResponse(ApproverNominationPageDto)
  list(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query() query: ApproverNominationsQueryDto,
  ) {
    return this.nominations.list(req, organizationId, query);
  }

  @Post()
  @UseGuards(RecentReauthGuard)
  @DurableMutation('access.named_approver.issue')
  @Throttle(WRITE_LIMIT)
  @ApiOperation({ summary: 'Name another person to approve one family' })
  @ProjectedResponse(ApproverNominationDto, { created: true })
  name(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: NameApproverDto,
  ) {
    return this.nominations.name(req, organizationId, dto);
  }

  @Post(':id/withdrawals')
  @UseGuards(RecentReauthGuard)
  @DurableMutation('access.named_approver.withdraw')
  @Throttle(WRITE_LIMIT)
  @ApiOperation({ summary: 'End a nomination by appending its withdrawal' })
  @ProjectedResponse(ApproverNominationDto, { created: true })
  withdraw(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: WithdrawApproverDto,
  ) {
    return this.nominations.withdraw(req, organizationId, id, dto);
  }
}
