import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { ownerReplay } from './owner-lifecycle.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import { requestGrantPrincipalId } from '../common/request-identity';
import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import {
  TenancyLifecycleCreateSchoolDto,
  TenancyLifecycleSchoolCreateResponseDto,
} from './dto/school-create.dto';
import { SchoolCreateService } from './school-create.service';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';
import { AdmitsRecordedTenantOwner } from '../auth/role-grants/recorded-owner-route.helper';

/**
 * BP-SCHOOL-CREATE-001 (feature 36 FR-014): atomic leaf/profile create under a
 * group root of the caller's own (server-derived) tenant. Requires the
 * `school.create` capability plus a purpose-bound step-up (both
 * deny-by-default) and authority over the group root itself.
 */
@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'LIFECYCLE.OPERATION.NOT_GRANTED, LIFECYCLE.STEP_UP.REQUIRED, or the caller scope does not cover the group',
})
@ApiNotFoundResponse({ description: 'Group not found in the caller tenant' })
@Controller('organization/schools')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.OWNER, UserRole.ORG_ADMIN)
@AdmitsRecordedTenantOwner()
export class SchoolCreateController {
  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    private readonly creates: SchoolCreateService,
  ) {}

  @ReplayedThrough(ownerReplay)
  @Post()
  @ApiOperation({
    summary:
      'Create a school leaf and its single profile in one transaction (SCHOOL_CREATE)',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description:
      'Bound to the body intent_id by the shared IdempotencyInterceptor',
  })
  @ApiCreatedResponse({
    type: TenancyLifecycleSchoolCreateResponseDto,
    description:
      'Pair created (a replay of the same intent returns the same creation)',
  })
  @ApiConflictResponse({
    description:
      'SCHOOL.CREATE.PARENT_INVALID, SCHOOL.PAIR.CONFLICT or LIFECYCLE.INTENT.CONFLICT',
  })
  async create(
    @Body() dto: TenancyLifecycleCreateSchoolDto,
    @Req() req: RoleScopedRequest & Request,
  ): Promise<TenancyLifecycleSchoolCreateResponseDto> {
    const actor = requestGrantPrincipalId(req);
    await beforeWrite(() => this.authority.assert(actor, 'school.create', req));
    return this.creates.create(
      requireTenantId(req.user?.tenant_id),
      actor,
      req.organizationScope,
      dto,
    );
  }
}
