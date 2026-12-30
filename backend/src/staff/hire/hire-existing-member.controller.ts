import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { RequireIdempotencyKeyGuard } from '../../auth/security-principal-threat.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ProjectedResponse } from '../../common/validation/response-projection';
import {
  HiringAdministratorGuard,
  type HiringRequest,
  type HiringScope,
} from './hire-existing-member.authority';
import {
  HiredStaffRecordDto,
  HireExistingMemberDto,
  StaffCandidatePageDto,
  StaffCandidateQueryDto,
} from './hire-existing-member.dto';
import { HireExistingMemberService } from './hire-existing-member.service';

const scopeOf = (request: HiringRequest) => request.hiringScope as HiringScope;

@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@ApiParam({ name: 'organizationId', format: 'uuid' })
@ApiForbiddenResponse({
  description:
    'Not the school administrator of this school, or AUTH.MFA.REQUIRED',
})
@Controller('schools/:organizationId')
@UseGuards(SupabaseGuard, HiringAdministratorGuard)
export class HireExistingMemberController {
  constructor(private readonly hires: HireExistingMemberService) {}

  @Get('staff-candidates')
  @ApiOperation({
    summary: 'Staff members of this school who have no staff record',
  })
  @ProjectedResponse(StaffCandidatePageDto)
  candidates(
    @Req() request: HiringRequest,
    @Query() query: StaffCandidateQueryDto,
  ): Promise<StaffCandidatePageDto> {
    return this.hires.candidates(scopeOf(request), query.after, query.limit);
  }

  @Post('staff-records')
  @UseGuards(RequireIdempotencyKeyGuard)
  @ApiOperation({
    summary: 'Create the staff record of an existing member; grants nothing',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(HiredStaffRecordDto, { created: true })
  @ApiNotFoundResponse({
    description: 'Not a live staff member of this school',
  })
  @ApiConflictResponse({ description: 'STAFF.RECORD.ALREADY_EXISTS' })
  hire(
    @Req() request: HiringRequest,
    @Body() dto: HireExistingMemberDto,
  ): Promise<HiredStaffRecordDto> {
    return this.hires.hire(scopeOf(request), dto.userId);
  }
}
