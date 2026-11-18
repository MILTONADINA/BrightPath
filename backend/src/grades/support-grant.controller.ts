import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import {
  CreateSupportGrantDto,
  RecordSupportPlanDto,
} from './dto/support-grant.dto';
import { SupportGrantService } from './support-grant.service';
import { SupportPlanService } from './support-plan.service';
import {
  SupportGrantRowResponseDto,
  SupportPlanRowResponseDto,
  SupportPlanUnderGrantResponseDto,
} from './dto/support-grant-response.dto';

/**
 * FR-024 / US-90.12: support grants and support plan entries. Support data is read
 * only under a grant; the grant's own purpose and grantee are checked by the service.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades/support')
@UseGuards(SupabaseGuard, RolesGuard)
export class SupportGrantController {
  constructor(
    private readonly grants: SupportGrantService,
    private readonly plans: SupportPlanService,
  ) {}

  @Post('grants')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary:
      'Grant one grantee minimum-purpose access to a learner support plan (expires; idempotent)',
  })
  @ApiCreatedResponse({ type: SupportGrantRowResponseDto })
  grant(
    @Body() dto: CreateSupportGrantDto,
    @Req() req: RoleScopedRequest,
  ): Promise<SupportGrantRowResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.grants.grant(tenantId, req.user.sub, dto);
  }

  @Post('grants/:id/revoke')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({ summary: 'Revoke a support grant (one-way; idempotent)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: SupportGrantRowResponseDto })
  revoke(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<SupportGrantRowResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.grants.revoke(id, tenantId, req.user.sub);
  }

  @Post('plans')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary:
      'Append a support plan entry for a learner (append-only; idempotent)',
  })
  @ApiCreatedResponse({ type: SupportPlanRowResponseDto })
  recordPlan(
    @Body() dto: RecordSupportPlanDto,
    @Req() req: RoleScopedRequest,
  ): Promise<SupportPlanRowResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.plans.recordPlan(tenantId, req.user.sub, dto);
  }

  @Get('grants/:id/plan')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.REGISTRAR,
    UserRole.TEACHER,
  )
  @ApiOperation({
    summary:
      'Read the latest support plan under a grant held by the caller (403 without a valid grant)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: SupportPlanUnderGrantResponseDto })
  readPlan(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<SupportPlanUnderGrantResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.plans.readPlanUnderGrant(id, tenantId, req.user.sub);
  }
}
