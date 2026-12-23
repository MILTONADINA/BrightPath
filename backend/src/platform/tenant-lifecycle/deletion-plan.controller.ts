import { requestGrantPrincipalId } from '../../common/request-identity';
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
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  ownPathTenant,
  TenancyLifecycleAuthority,
} from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { DeletionPlanService } from './deletion-plan.service';
import { ownerDeletionPlan } from './deletion-plan-owner-view.helper';
import {
  TenancyLifecycleCreateDeletionPlanDto,
  TenancyLifecycleDeletionPlanResponseDto,
  TenancyLifecycleExecuteDeletionPlanDto,
} from './dto/deletion-plan.dto';

/**
 * BP-TENANT-DELETE-001 (feature 36 FR-019, FR-020). The path tenant must be
 * the caller's own (feature 30 FR-050); creating or executing a plan needs the
 * recorded owner's `tenant.delete` plus a purpose-bound step-up (identity
 * verification). Execution answers RELEASE.OPERATION.DISABLED in
 * FIRST_SCHOOL_PORTAL_V1 (retain-and-restrict).
 */
@ApiTags('Tenancy Lifecycle')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'LIFECYCLE.OPERATION.NOT_GRANTED or LIFECYCLE.STEP_UP.REQUIRED',
})
@ApiNotFoundResponse({
  description:
    'TENANT.NOT_FOUND, TENANT.DELETION.PLAN_NOT_FOUND or RELEASE.OPERATION.DISABLED',
})
@Controller('platform/tenants/:tenantId/deletion-plans')
@UseGuards(SupabaseGuard)
export class DeletionPlanController {
  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    private readonly plans: DeletionPlanService,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'Create a dry-run deletion plan (TENANT_DELETE_PLAN)',
  })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiCreatedResponse({
    type: TenancyLifecycleDeletionPlanResponseDto,
    description:
      'Dry-run inventory of every store (a replay returns the same plan)',
  })
  @ApiConflictResponse({
    description: 'TENANT.DELETION.POLICY_REQUIRED or LIFECYCLE.INTENT.CONFLICT',
  })
  async create(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: TenancyLifecycleCreateDeletionPlanDto,
    @Req() req: Request,
  ): Promise<TenancyLifecycleDeletionPlanResponseDto> {
    const actor = requestGrantPrincipalId(req);
    const own = ownPathTenant(req, tenantId, 'tenant.delete');
    await this.authority.assert(actor, 'tenant.delete', req, own);
    return ownerDeletionPlan(await this.plans.createDryRun(own, actor, dto));
  }

  @Get(':planId')
  @ApiOperation({
    summary: 'Read a deletion plan and its per-store outcomes (<= 100 items)',
  })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiParam({ name: 'planId', format: 'uuid' })
  @ApiOkResponse({ type: TenancyLifecycleDeletionPlanResponseDto })
  async read(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('planId', ParseUUIDPipe) planId: string,
    @Req() req: Request,
  ): Promise<TenancyLifecycleDeletionPlanResponseDto> {
    const actor = requestGrantPrincipalId(req);
    const own = ownPathTenant(req, tenantId, 'tenant.lifecycle.read');
    await this.authority.assertGranted(
      actor,
      'tenant.lifecycle.read',
      req,
      own,
    );
    return ownerDeletionPlan(await this.plans.read(own, planId));
  }

  @Post(':planId/execute')
  @ApiOperation({
    summary:
      'Run one resumable execution pass (TENANT_DELETE_EXECUTE; disabled)',
  })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiParam({ name: 'planId', format: 'uuid' })
  @ApiCreatedResponse({ type: TenancyLifecycleDeletionPlanResponseDto })
  @ApiConflictResponse({
    description: 'TENANT.DELETION.POLICY_REQUIRED or LIFECYCLE.INTENT.CONFLICT',
  })
  async execute(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('planId', ParseUUIDPipe) planId: string,
    @Body() dto: TenancyLifecycleExecuteDeletionPlanDto,
    @Req() req: Request,
  ): Promise<TenancyLifecycleDeletionPlanResponseDto> {
    const actor = requestGrantPrincipalId(req);
    const own = ownPathTenant(req, tenantId, 'tenant.delete');
    await this.authority.assert(actor, 'tenant.delete', req, own);
    return ownerDeletionPlan(
      await this.plans.execute(own, planId, actor, dto),
    );
  }
}
