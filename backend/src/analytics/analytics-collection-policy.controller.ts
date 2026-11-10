import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { analyticsAccessContext } from './analytics-access-scope.helper';
import { analyticsLeafOrganizationId } from './analytics-leaf-scope.helper';
import { AnalyticsCollectionPolicyService } from './analytics-collection-policy.service';
import {
  ConfigureCollectionPolicyDto,
  WithdrawCollectionPolicyDto,
} from './dto/participation.dto';

/** Policy authority: the school's administrators (LB-07 signed versions). */
const POLICY_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
] as const;

/**
 * FR-004 / LB-07: configures or withdraws the school's participation collection.
 * The school is the caller's single leaf (never the body); withdrawal stops
 * collection and purges projections in one transaction.
 */
@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics/participation/collection-policy')
@UseGuards(SupabaseGuard, RolesGuard)
export class AnalyticsCollectionPolicyController {
  constructor(private readonly policy: AnalyticsCollectionPolicyService) {}

  @Post('versions')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...POLICY_ROLES)
  @ApiOperation({
    summary:
      'Configure the participation collection under a signed policy version',
  })
  @ApiResponse({
    status: 201,
    description: 'ACTIVE version recorded or replayed',
  })
  @ApiResponse({
    status: 403,
    description: 'No single school leaf for the caller',
  })
  @ApiResponse({
    status: 409,
    description: 'Collection already active or intent reused',
  })
  async configure(
    @Body() dto: ConfigureCollectionPolicyDto,
    @Req() req: RoleScopedRequest,
  ) {
    const context = analyticsAccessContext(req);
    return this.policy.configure(
      {
        tenantId: context.tenantId,
        organizationId: analyticsLeafOrganizationId(context.organizationScope),
      },
      context.userId,
      {
        intentId: dto.intent_id,
        collectionCode: dto.collection_code,
        policyRef: dto.policy_ref,
      },
    );
  }

  @Post('withdrawals')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...POLICY_ROLES)
  @ApiOperation({
    summary:
      'Withdraw the participation collection: stop, delete indicator copies, reconcile recognition audience',
  })
  @ApiResponse({
    status: 201,
    description: 'WITHDRAWN version recorded with purge counts',
  })
  @ApiResponse({
    status: 403,
    description: 'No single school leaf for the caller',
  })
  @ApiResponse({
    status: 409,
    description: 'No active collection or intent reused',
  })
  async withdraw(
    @Body() dto: WithdrawCollectionPolicyDto,
    @Req() req: RoleScopedRequest,
  ) {
    const context = analyticsAccessContext(req);
    return this.policy.withdraw(
      {
        tenantId: context.tenantId,
        organizationId: analyticsLeafOrganizationId(context.organizationScope),
      },
      context.userId,
      {
        intentId: dto.intent_id,
        collectionCode: dto.collection_code,
        policyRef: dto.policy_ref,
      },
    );
  }
}
