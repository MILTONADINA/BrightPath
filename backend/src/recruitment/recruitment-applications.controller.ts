import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { recruitmentActorOf } from './recruitment-actor.helper';
import {
  RecruitmentCapabilityGuard,
  RequireRecruitmentCapability,
} from './recruitment-capability.guard';
import { SubmitRecruitmentApplicationDto } from './recruitment-application.dto';
import { RecruitmentApplicationsService } from './recruitment-applications.service';
import { RecruitmentApplicationViewDto } from './recruitment-application-response.dto';
import { RecruitmentReplay } from './recruitment-replay-view.helper';

/**
 * BPA-RECRUITMENT staff-recorded applications (FR-011, FR-012, FR-014). Routes
 * are relative to /api/v1. The public applicant intake is P3 and not exposed here.
 */
@ApiTags('Recruitment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('recruitment/requisitions')
@UseGuards(SupabaseGuard, RolesGuard, RecruitmentCapabilityGuard)
@RequireRecruitmentCapability('recruitment.application.review')
@AdmitsSchoolGrant('recruitment.application.review')
export class RecruitmentApplicationsController {
  constructor(private readonly service: RecruitmentApplicationsService) {}

  @Post(':id/applications')
  @RecruitmentReplay('recruitment.application.review', 'application')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Record a data-minimised application against a published requisition (idempotent by intent_id; creates no account, employee, offer, payee or role)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: RecruitmentApplicationViewDto })
  submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SubmitRecruitmentApplicationDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentApplicationViewDto> {
    return this.service.submit(recruitmentActorOf(req), id, body);
  }
}
