import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Headers,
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
import { Roles } from '../auth/roles.decorator';
import {
  CreateFeePolicyDto,
  FeePolicyListQueryDto,
  FeePolicyPageResponseDto,
  FeePolicyResponses,
  FeePolicyVersionResponseDto,
  PublishFeePolicyDto,
  UpdateFeePolicyDto,
} from './dto/fee-policy.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import {
  FEE_POLICY_DRAFT_ROLES,
  FEE_POLICY_PUBLISH_ROLES,
  FeePolicyMutationResponses,
  FeePolicyRequest,
  requireFeePolicyIdempotencyKey,
} from './fee-policy-controller.helper';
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
  @FeePolicyMutationResponses([201, FeePolicyVersionResponseDto], 400, 404)
  @Roles(...FEE_POLICY_DRAFT_ROLES)
  createFeePolicy(
    @Request() req: FeePolicyRequest,
    @Body() data: CreateFeePolicyDto,
    @Headers('idempotency-key') operationKey?: string,
  ) {
    requireFeePolicyIdempotencyKey(operationKey);
    return this.policies.create(
      requireActorId(req.user.sub),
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
    @Request() req: FeePolicyRequest,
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
    @Request() req: FeePolicyRequest,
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
  @FeePolicyMutationResponses([200, FeePolicyVersionResponseDto], 400, 404, 409)
  @Roles(...FEE_POLICY_DRAFT_ROLES)
  updateFeePolicy(
    @Request() req: FeePolicyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateFeePolicyDto,
    @Headers('idempotency-key') operationKey?: string,
  ) {
    requireFeePolicyIdempotencyKey(operationKey);
    return this.policies.update(
      requireActorId(req.user.sub),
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
  @FeePolicyMutationResponses([201, FeePolicyVersionResponseDto], 400, 404, 409)
  @Roles(...FEE_POLICY_PUBLISH_ROLES)
  publishFeePolicy(
    @Request() req: FeePolicyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: PublishFeePolicyDto,
    @Headers('idempotency-key') operationKey?: string,
  ) {
    requireFeePolicyIdempotencyKey(operationKey);
    return this.publisher.publish(
      requireActorId(req.user.sub),
      id,
      data,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }
}
