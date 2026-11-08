import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { FeePolicyService } from './fee-policy.service';
import { FeePolicyPublishService } from './fee-policy-publish.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateFeePolicyDto,
  FeePolicyListQueryDto,
  FeePolicyPageResponseDto,
  FeePolicyResponses,
  FeePolicyVersionResponseDto,
  PublishFeePolicyDto,
  UpdateFeePolicyDto,
} from './dto/fee-policy.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';

/** Draft-edit authority (BP-FEE-POLICY-DRAFT-001). */
const FEE_POLICY_DRAFT_ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
] as const;

/**
 * Publication is a separate authority (BP-FEE-POLICY-PUBLISH-001, LB-06-F06).
 * A finance preparer holding draft-edit authority alone cannot publish.
 */
const FEE_POLICY_PUBLISH_ROLES = [UserRole.ADMIN, UserRole.BURSAR] as const;

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceFeePolicyController {
  constructor(
    private readonly policies: FeePolicyService,
    private readonly publisher: FeePolicyPublishService,
  ) {}

  @Post('fee-policy-drafts')
  @ApiOperation({ summary: 'Create a fee policy draft' })
  @FeePolicyResponses([201, FeePolicyVersionResponseDto], 400, 404)
  @Roles(...FEE_POLICY_DRAFT_ROLES)
  createFeePolicy(
    @Request() req: RoleScopedRequest,
    @Body() data: CreateFeePolicyDto,
  ) {
    return this.policies.create(
      req.user.sub,
      data,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }

  @Get('fee-policy-drafts')
  @ApiOperation({
    summary: 'List fee policy drafts and published versions (max 100 per page)',
  })
  @FeePolicyResponses([200, FeePolicyPageResponseDto], 400)
  @Roles(...FEE_POLICY_DRAFT_ROLES)
  listFeePolicies(
    @Request() req: RoleScopedRequest,
    @Query() query: FeePolicyListQueryDto,
  ) {
    return this.policies.list(
      query,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }

  @Get('fee-policy-drafts/:id')
  @ApiOperation({ summary: 'Get a fee policy draft or published version' })
  @FeePolicyResponses([200, FeePolicyVersionResponseDto], 400, 404)
  @Roles(...FEE_POLICY_DRAFT_ROLES)
  getFeePolicy(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.policies.findOne(
      id,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }

  @Patch('fee-policy-drafts/:id')
  @ApiOperation({
    summary: 'Edit a fee policy draft (published versions are immutable)',
  })
  @FeePolicyResponses([200, FeePolicyVersionResponseDto], 400, 404, 409)
  @Roles(...FEE_POLICY_DRAFT_ROLES)
  updateFeePolicy(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateFeePolicyDto,
  ) {
    return this.policies.update(
      req.user.sub,
      id,
      data,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }

  @Post('fee-policy-drafts/:id/publish')
  @ApiOperation({
    summary:
      'Publish one immutable version of a draft revision (approver must differ from the drafter)',
  })
  @FeePolicyResponses([201, FeePolicyVersionResponseDto], 400, 404, 409)
  @Roles(...FEE_POLICY_PUBLISH_ROLES)
  publishFeePolicy(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: PublishFeePolicyDto,
  ) {
    return this.publisher.publish(
      req.user.sub,
      id,
      data,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }
}
