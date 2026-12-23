import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { ApproverOwnNominationsService } from './approver-own-nominations.service';
import { OwnApproverNominationListDto } from './dto/approver-own-nominations.dto';

/** How a screen learns the person is a named approver: their own rows, never a
 * role label (feature-30 FR-091). No release admission: a restricted runtime
 * refuses it until a manifest lists it.
 */
@ApiTags('Access - Named approvers')
@ApiBearerAuth('supabase-jwt')
@Controller('access/approver-nominations')
@UseGuards(SupabaseGuard)
export class ApproverOwnNominationsController {
  constructor(private readonly own: ApproverOwnNominationsService) {}

  @Get('mine')
  @ApiOperation({ summary: "The caller's own live approver nominations" })
  @ProjectedResponse(OwnApproverNominationListDto)
  mine(@Req() req: AuthenticatedRequest) {
    return this.own.mine(req);
  }
}
