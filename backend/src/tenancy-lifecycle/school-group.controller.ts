import {
  CreateSchoolGroupDto,
  SchoolGroupCreatedDto,
} from './dto/create-school-group.dto';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { ownerReplay } from './owner-lifecycle.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import { requestGrantPrincipalId } from '../common/request-identity';
import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { SchoolCreateService } from './school-create.service';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';
import { AdmitsRecordedTenantOwner } from '../auth/role-grants/recorded-owner-route.helper';

@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'LIFECYCLE.OPERATION.NOT_GRANTED, LIFECYCLE.STEP_UP.REQUIRED, or the caller scope does not cover the group',
})
@Controller('organization/schools')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.OWNER, UserRole.ORG_ADMIN)
@AdmitsRecordedTenantOwner()
export class SchoolGroupController {
  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    private readonly creates: SchoolCreateService,
  ) {}

  @ReplayedThrough(ownerReplay)
  @Post('groups')
  @ApiOperation({
    summary: 'Add an administrative group under the tenant root',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse({ type: SchoolGroupCreatedDto })
  async createGroup(
    @Body() dto: CreateSchoolGroupDto,
    @Req() req: RoleScopedRequest & Request,
  ): Promise<SchoolGroupCreatedDto> {
    const actor = requestGrantPrincipalId(req);
    await beforeWrite(() => this.authority.assert(actor, 'school.create', req));
    return this.creates.createGroup(
      requireTenantId(req.user?.tenant_id),
      actor,
      dto,
    );
  }
}
