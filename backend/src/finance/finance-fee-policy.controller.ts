import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Headers,
  Param,
  Query,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import { FeeMoneyWrite } from '../finance-collection/finance-collection-capability.guard';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { FeePolicyService } from './fee-policy.service';
import { FeePolicyPublishService } from './fee-policy-publish.service';
import {
  CreateFeePolicyDto,
  FeePolicyListQueryDto,
  FeePolicyPageResponseDto,
  FeePolicyResponses,
  FeePolicyVersionReadResponseDto,
  FeePolicyVersionResponseDto,
  PublishFeePolicyDto,
  UpdateFeePolicyDto,
} from './dto/fee-policy.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import {
  FeePolicyControllerSecurity,
  FeePolicyDraftAuthority,
  FeePolicyDraftReadAuthority,
  FeePolicyMutationResponses,
  FeePolicyPublishAuthority,
  FeePolicyRequest,
  feePolicyScope,
  requireFeePolicyIdempotencyKey,
} from './fee-policy-controller.helper';

/** FR-015 drafts and FR-016 publication; authority is capability-only. */
@ApiTags('Finance')
@Controller('finance')
@FeePolicyControllerSecurity()
export class FinanceFeePolicyController {
  constructor(
    private readonly policies: FeePolicyService,
    private readonly publisher: FeePolicyPublishService,
  ) {}

  @Post('fee-policy-drafts')
  @ApiOperation({ summary: 'Create a fee policy draft' })
  @FeePolicyMutationResponses([201, FeePolicyVersionResponseDto], 400, 404)
  @FeePolicyDraftAuthority()
  createFeePolicy(
    @Request() req: FeePolicyRequest,
    @Body() data: CreateFeePolicyDto,
    @Headers('idempotency-key') operationKey?: string,
  ) {
    requireFeePolicyIdempotencyKey(operationKey);
    return this.policies.create(
      requireActorId(req.user.sub),
      data,
      feePolicyScope(req),
      requireTenantId(req.user.tenant_id),
    );
  }

  @Get('fee-policy-drafts')
  @ApiOperation({
    summary: 'List fee policy drafts and published versions (max 100 per page)',
  })
  @FeePolicyResponses([200, FeePolicyPageResponseDto], 400)
  @FeePolicyDraftReadAuthority()
  listFeePolicies(
    @Request() req: FeePolicyRequest,
    @Query() query: FeePolicyListQueryDto,
  ) {
    return this.policies.list(
      query,
      feePolicyScope(req),
      requireTenantId(req.user.tenant_id),
    );
  }

  @Get('fee-policy-drafts/:id')
  @ApiOperation({ summary: 'Get a fee policy draft or published version' })
  @FeePolicyResponses([200, FeePolicyVersionReadResponseDto], 400, 404)
  @FeePolicyDraftReadAuthority()
  getFeePolicy(
    @Request() req: FeePolicyRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.policies.findOne(
      id,
      feePolicyScope(req),
      requireTenantId(req.user.tenant_id),
    );
  }

  @Patch('fee-policy-drafts/:id')
  @ApiOperation({
    summary: 'Edit a fee policy draft (published versions are immutable)',
  })
  @FeePolicyMutationResponses([200, FeePolicyVersionResponseDto], 400, 404, 409)
  @FeePolicyDraftAuthority()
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
      feePolicyScope(req),
      requireTenantId(req.user.tenant_id),
    );
  }

  @Post('fee-policy-drafts/:id/publish')
  @FeeMoneyWrite()
  @ApiOperation({
    summary:
      'Publish one immutable version of a draft revision (approver must differ from the drafter)',
  })
  @FeePolicyMutationResponses([201, FeePolicyVersionResponseDto], 400, 404, 409)
  @FeePolicyPublishAuthority()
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
      feePolicyScope(req),
      requireTenantId(req.user.tenant_id),
    );
  }
}
