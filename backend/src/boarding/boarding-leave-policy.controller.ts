import { Controller, Post, Body, UseGuards, Req } from '@nestjs/common';
import { BoardingApiController } from './boarding-api-controller.decorator';
import {
  ApiOperation,
  ApiResponse,
  ApiConflictResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { BOARDING_WELFARE_MANAGE_ROLES } from './boarding-welfare.access';
import { ConfigureLeavePolicyDto } from './dto/boarding-leave-policy.dto';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import { configureLeavePolicy } from './boarding-leave-policy-publish.helper';
import { PrismaService } from '../prisma/prisma.service';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { BoardingLeavePolicyVersionView } from './dto/boarding-custody-response.dto';

/**
 * A school publishes its leave policy version. There is no default; until one
 * is published every leave approval is refused with POLICY_NOT_CONFIGURED
 * (BP-BOARDING-LEAVE-APPROVE-001, LB-07).
 */
@BoardingApiController()
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingLeavePolicyController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('leave-policies')
  @Roles(...BOARDING_WELFARE_MANAGE_ROLES)
  @ApiOperation({
    summary:
      'Publish a new leave policy version for a school (idempotent by intent_id)',
  })
  @ApiResponse({
    status: 201,
    type: BoardingLeavePolicyVersionView,
    description: 'Leave policy version recorded',
  })
  @ApiConflictResponse({ description: 'INTENT_CONFLICT' })
  publishLeavePolicy(
    @Body() data: ConfigureLeavePolicyDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return configureLeavePolicy(
      this.prisma,
      tenantId,
      data.organization_id,
      actorId,
      data,
      boardingRequestScope(req),
    );
  }
}
