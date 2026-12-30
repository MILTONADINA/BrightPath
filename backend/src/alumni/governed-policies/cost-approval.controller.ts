import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  ALUMNI_POLICY_AUDIT,
  type PolicyAuditWriter,
} from './governed-policy-audit';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { ProjectedResponse } from '../../common/validation/response-projection';
import {
  ALUMNI_POLICY_PORTS,
  type AlumniPolicyPorts,
} from './governed-policy.ports';
import { AlumniCostApprovalService } from './cost-approval.service';
import {
  CostApprovalRequestDto,
  CostApprovalRevokeDto,
} from './cost-approval.dto';
import {
  PolicyDecisionDto,
  PolicyListQueryDto,
  PolicyReceiptPageDto,
  PolicyWriteResultDto,
} from './governed-policy.dto';
import {
  pageView,
  policyActorFrom,
  writeView,
  type PolicyRequest,
} from './governed-policy-http.helper';

/**
 * J174. Capability and named-approver gated through the policy ports, never
 * role gated; every operation is refused until the release admits it.
 */
@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@ApiNotFoundResponse({ description: 'Not found' })
@Controller('alumni/cost-owner-approvals')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
@Throttle({ medium: { limit: 30, ttl: 10_000 } })
export class AlumniCostApprovalController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ALUMNI_POLICY_AUDIT) private readonly audit: PolicyAuditWriter,
    @Inject(ALUMNI_POLICY_PORTS) private readonly ports: AlumniPolicyPorts,
  ) {}

  private get service() {
    return new AlumniCostApprovalService({
      prisma: this.prisma,
      audit: this.audit,
      ports: this.ports,
    });
  }

  private actor(req: PolicyRequest) {
    return policyActorFrom(req, this.ports, 'alumni.cost_owner');
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Request a cost-owner approval' })
  @ProjectedResponse(PolicyWriteResultDto, { created: true })
  async request(
    @Req() req: PolicyRequest,
    @Body() body: CostApprovalRequestDto,
  ): Promise<PolicyWriteResultDto> {
    return writeView(await this.service.request(await this.actor(req), body));
  }

  @Post('revocations')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Supersede the current approval with a revocation' })
  @ProjectedResponse(PolicyWriteResultDto)
  async revoke(
    @Req() req: PolicyRequest,
    @Body() body: CostApprovalRevokeDto,
  ): Promise<PolicyWriteResultDto> {
    return writeView(await this.service.revoke(await this.actor(req), body));
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve a request as a named approver' })
  @ProjectedResponse(PolicyWriteResultDto)
  async approve(
    @Req() req: PolicyRequest,
    @Param('id', ParseUUIDPipe) requestId: string,
    @Body() body: PolicyDecisionDto,
  ): Promise<PolicyWriteResultDto> {
    const actor = await this.actor(req);
    return writeView(await this.service.approve(actor, { ...body, requestId }));
  }

  @Get()
  @ApiOperation({ summary: 'Requests and decisions (keyset, <=100)' })
  @ProjectedResponse(PolicyReceiptPageDto)
  async list(
    @Req() req: PolicyRequest,
    @Query() query: PolicyListQueryDto,
  ): Promise<PolicyReceiptPageDto> {
    return pageView(await this.service.list(await this.actor(req), query));
  }
}
