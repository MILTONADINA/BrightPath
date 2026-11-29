import { Body, Controller, Param, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AlumniDmOperation } from './alumni-dm-operations';
import { AlumniDmOperationGuard } from './alumni-dm-operation.guard';
import { AlumniDmScopeService } from './alumni-dm-scope.service';
import { AlumniMentorshipRelationshipService } from './alumni-mentorship-relationship.service';
import {
  AlumniMentorshipCheckInDto,
  AlumniMentorshipComplaintDto,
  AlumniMentorshipExitDto,
  AlumniMentorshipIdParamDto,
} from './dto/alumni-mentorship.dto';
import { AlumniMentorshipCheckInResponseDto } from './dto/alumni-mentorship-response.dto';
import {
  AlumniMentorshipComplaintResponseDto,
  AlumniMentorshipExitResponseDto,
} from './dto/alumni-mentorship-transition-response.dto';

/** Feature 45 FR-006 relationship evidence and safe exit routes. */
@ApiTags('Alumni Mentorship')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@ApiNotFoundResponse({
  description: 'Not a party, not found, or RELEASE.OPERATION.DISABLED',
})
@Controller('mentorship/relationships')
@UseGuards(SupabaseGuard, AlumniDmOperationGuard)
export class AlumniMentorshipRelationshipController {
  constructor(
    private readonly scope: AlumniDmScopeService,
    private readonly relationships: AlumniMentorshipRelationshipService,
  ) {}

  @Post(':id/check-ins')
  @AlumniDmOperation('MENTORSHIP_CHECK_IN')
  @ApiOperation({
    summary: 'Record a periodic check-in (participant or reviewer)',
  })
  @ApiResponse({
    status: 201,
    type: AlumniMentorshipCheckInResponseDto,
    description: 'Check-in evidence recorded',
  })
  async checkIn(
    @Req() req: Request,
    @Param() p: AlumniMentorshipIdParamDto,
    @Body() dto: AlumniMentorshipCheckInDto,
  ) {
    const scope = await this.scope.resolveAny(req, [
      'mentorship.participate',
      'mentorship.review',
    ]);
    return this.relationships.checkIn(scope, p.id, dto);
  }

  @Post(':id/complaints')
  @AlumniDmOperation('MENTORSHIP_COMPLAINT')
  @ApiOperation({
    summary: 'Raise a complaint; suspends and routes to safeguarding',
  })
  @ApiResponse({
    status: 201,
    type: AlumniMentorshipComplaintResponseDto,
    description:
      'Complaint routed to safeguarding (a replay answers the same body)',
  })
  async complain(
    @Req() req: Request,
    @Param() p: AlumniMentorshipIdParamDto,
    @Body() dto: AlumniMentorshipComplaintDto,
  ) {
    const scope = await this.scope.resolve(req, 'mentorship.participate');
    return this.relationships.complain(scope, p.id, dto);
  }

  @Post(':id/exit')
  @AlumniDmOperation('MENTORSHIP_EXIT')
  @ApiOperation({
    summary: 'Withdraw or reassign safely (no contact details exposed)',
  })
  @ApiResponse({
    status: 201,
    type: AlumniMentorshipExitResponseDto,
    description: 'Relationship ended',
  })
  @ApiResponse({ status: 409, description: 'MENTORSHIP.VERSION_CONFLICT' })
  async exit(
    @Req() req: Request,
    @Param() p: AlumniMentorshipIdParamDto,
    @Body() dto: AlumniMentorshipExitDto,
  ) {
    const scope = await this.scope.resolveAny(req, [
      'mentorship.participate',
      'mentorship.review',
    ]);
    return this.relationships.exit(scope, p.id, dto);
  }
}
