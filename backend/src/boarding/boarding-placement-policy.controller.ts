import { Controller, Post, Body, UseGuards, Req } from '@nestjs/common';
import { BoardingApiController } from './boarding-api-controller.decorator';
import {
  ApiOperation,
  ApiResponse,
  ApiConflictResponse,
} from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { BOARDING_WELFARE_MANAGE_ROLES } from './boarding-welfare.access';
import { ConfigurePlacementPolicyDto } from './dto/boarding.dto';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import { configurePlacementPolicy } from './boarding-placement-policy.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { BoardingPlacementPolicyVersionView } from './dto/boarding-residence-response.dto';

/** A school configures its placement policy; there is no default (BP-BOARDING-PLACE-001). */
@BoardingApiController()
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingPlacementPolicyController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('placement-policies')
  @Roles(...BOARDING_WELFARE_MANAGE_ROLES)
  @ApiOperation({
    summary:
      'Configure a new placement policy version for a school (idempotent by intent_id)',
  })
  @ApiResponse({
    status: 201,
    type: BoardingPlacementPolicyVersionView,
    description: 'Policy version recorded',
  })
  @ApiConflictResponse({ description: 'INTENT_CONFLICT' })
  configurePolicy(
    @Body() data: ConfigurePlacementPolicyDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return configurePlacementPolicy(
      this.prisma,
      tenantId,
      data.organization_id,
      actorId,
      data,
      boardingRequestScope(req),
    );
  }
}
