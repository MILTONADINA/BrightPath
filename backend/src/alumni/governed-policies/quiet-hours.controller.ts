import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { isImpersonatedRequest } from '../../common/request-identity';
import { requireTenantId } from '../../common/require-tenant-id';
import { ProjectedResponse } from '../../common/validation/response-projection';
import {
  ALUMNI_POLICY_AUDIT,
  type PolicyAuditWriter,
} from './governed-policy-audit';
import {
  ALUMNI_POLICY_PORTS,
  type AlumniPolicyPorts,
  type PolicyActor,
} from './governed-policy.ports';
import { AlumniQuietHoursService } from './quiet-hours.service';
import {
  PolicyReceiptPageDto,
  PolicyWriteResultDto,
} from './governed-policy.dto';
import {
  pageView,
  writeView,
  type PolicyRequest,
} from './governed-policy-http.helper';
import {
  QuietHoursDraftDto,
  QuietHoursInForceDto,
  QuietHoursListQueryDto,
  QuietHoursPublishDto,
  QuietHoursSchoolQueryDto,
} from './quiet-hours.dto';

/**
 * J173. No role gate: the school-named approver grant decides, checked against
 * the school the caller names inside the token's tenant.
 */
@ApiTags('Alumni Communications')
@ApiBearerAuth('supabase-jwt')
@Controller('alumni/quiet-hours-policies')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
@Throttle({ medium: { limit: 30, ttl: 10_000 } })
export class AlumniQuietHoursPolicyController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ALUMNI_POLICY_AUDIT) private readonly audit: PolicyAuditWriter,
    @Inject(ALUMNI_POLICY_PORTS) private readonly ports: AlumniPolicyPorts,
  ) {}

  private get service() {
    return new AlumniQuietHoursService({
      prisma: this.prisma,
      audit: this.audit,
      ports: this.ports,
    });
  }

  private actor(req: PolicyRequest, organizationId: string): PolicyActor {
    // `sub` is the impersonated person; their grants are never read.
    if (isImpersonatedRequest(req)) throw new ForbiddenException();
    const userId = req.user?.sub ?? req.user?.userId;
    if (!userId) throw new UnauthorizedException();
    return {
      tenantId: requireTenantId(req.user?.tenant_id),
      organizationId,
      userId,
    };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Draft a quiet-hours version' })
  @ProjectedResponse(PolicyWriteResultDto, { created: true })
  async propose(
    @Req() req: PolicyRequest,
    @Body() { organizationId, ...values }: QuietHoursDraftDto,
  ): Promise<PolicyWriteResultDto> {
    return writeView(
      await this.service.propose(this.actor(req, organizationId), values),
    );
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Publish a draft as a second named approver' })
  @ProjectedResponse(PolicyWriteResultDto)
  async publish(
    @Req() req: PolicyRequest,
    @Param('id', ParseUUIDPipe) proposalId: string,
    @Body() { organizationId, ...decision }: QuietHoursPublishDto,
  ): Promise<PolicyWriteResultDto> {
    return writeView(
      await this.service.publish(this.actor(req, organizationId), {
        ...decision,
        proposalId,
      }),
    );
  }

  @Get()
  @ApiOperation({ summary: 'Drafts and publications (keyset, <=100)' })
  @ProjectedResponse(PolicyReceiptPageDto)
  async list(
    @Req() req: PolicyRequest,
    @Query() { organizationId, ...page }: QuietHoursListQueryDto,
  ): Promise<PolicyReceiptPageDto> {
    return pageView(
      await this.service.list(this.actor(req, organizationId), page),
    );
  }

  @Get('current')
  @ApiOperation({ summary: 'The quiet-hours policy in force' })
  @ProjectedResponse(QuietHoursInForceDto)
  async current(
    @Req() req: PolicyRequest,
    @Query() { organizationId }: QuietHoursSchoolQueryDto,
  ) {
    const actor = this.actor(req, organizationId);
    // Same audience as the list: refuses anyone without the school's grant.
    await this.service.list(actor, { limit: 1 });
    return this.service.current(actor);
  }
}
