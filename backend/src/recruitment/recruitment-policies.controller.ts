import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { recruitmentActorOf } from './recruitment-actor.helper';
import {
  RecruitmentCapabilityGuard,
  RequireRecruitmentCapability,
} from './recruitment-capability.guard';
import {
  CreateRecruitmentPolicyDraftDto,
  ListRecruitmentPoliciesQueryDto,
  PublishRecruitmentPolicyDto,
} from './recruitment-policy.dto';
import { RecruitmentPoliciesService } from './recruitment-policies.service';

/**
 * BPA-RECRUITMENT school policy versions (staff). Routes are relative to
 * /api/v1. The school admin capability recruitment.policy.manage is required;
 * until a grant source exists every route here refuses (deny by default).
 */
@ApiTags('Recruitment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('recruitment/policies')
@UseGuards(SupabaseGuard, RolesGuard, RecruitmentCapabilityGuard)
@RequireRecruitmentCapability('recruitment.policy.manage')
export class RecruitmentPoliciesController {
  constructor(private readonly service: RecruitmentPoliciesService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Draft a school recruitment policy version (idempotent by intent_id; no default values)',
  })
  createDraft(
    @Body() body: CreateRecruitmentPolicyDraftDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.createDraft(recruitmentActorOf(req), body);
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Publish a complete policy draft; a published version is immutable (idempotent by intent_id)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PublishRecruitmentPolicyDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.publish(recruitmentActorOf(req), id, body);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'List policy versions in scope, newest first (keyset, at most 100)',
  })
  list(
    @Query() query: ListRecruitmentPoliciesQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.list(recruitmentActorOf(req), query);
  }
}
