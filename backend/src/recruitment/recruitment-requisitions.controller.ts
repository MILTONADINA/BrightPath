import {
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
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
import { RecruitmentRequisitionsService } from './recruitment-requisitions.service';
import {
  CreateRecruitmentRequisitionDto,
  EditRecruitmentRequisitionDto,
  PublishRecruitmentRequisitionDto,
  SupersedeRecruitmentRequisitionDto,
} from './recruitment-requisition.dto';
import { RecruitmentRequisitionViewDto } from './recruitment-requisition-response.dto';
import { RecruitmentReplay } from './recruitment-replay-view.helper';

/**
 * BPA-RECRUITMENT requisitions (staff, ADR-005 BFF session). Routes are
 * relative to /api/v1. Every mutation carries intent_id; school scope comes
 * from the caller's role rows, never from the body alone.
 */
@ApiTags('Recruitment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('recruitment/requisitions')
@UseGuards(SupabaseGuard, RolesGuard, RecruitmentCapabilityGuard)
@RequireRecruitmentCapability('recruitment.requisition.publish')
@AdmitsSchoolGrant('recruitment.requisition.publish')
export class RecruitmentRequisitionsController {
  constructor(private readonly service: RecruitmentRequisitionsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'Create a draft requisition version (idempotent by intent_id)',
  })
  @ApiCreatedResponse({ type: RecruitmentRequisitionViewDto })
  create(
    @Body() body: CreateRecruitmentRequisitionDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentRequisitionViewDto> {
    return this.service.create(recruitmentActorOf(req), body);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Edit a draft requisition; the revision advances so earlier reviews go stale (FR-009)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: RecruitmentRequisitionViewDto })
  edit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: EditRecruitmentRequisitionDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentRequisitionViewDto> {
    return this.service.edit(recruitmentActorOf(req), id, body);
  }

  @Post(':id/publish')
  @RecruitmentReplay('recruitment.requisition.publish', 'requisition')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Publish exactly the reviewed draft revision; refused when incomplete, stale, conflicted or unconfigured (FR-008/FR-009)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: RecruitmentRequisitionViewDto })
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PublishRecruitmentRequisitionDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentRequisitionViewDto> {
    return this.service.publish(recruitmentActorOf(req), id, body);
  }

  @Post(':id/supersede')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Refused while publishing needs a second person: a supersession would publish its own author’s content (FR-010, PROVISIONAL)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: RecruitmentRequisitionViewDto })
  supersede(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SupersedeRecruitmentRequisitionDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentRequisitionViewDto> {
    // PROVISIONAL (b0101): one body would be authored and published by one
    // person. Draft a new requisition; another person publishes it.
    void [id, body, req];
    throw Object.assign(
      new ForbiddenException('RECRUITMENT_SECOND_PERSON_REQUIRED'),
      { provenNoEffect: true },
    );
  }
}
