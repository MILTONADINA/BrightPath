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
import { AlumniDirectoryDisclosureService } from './directory-disclosure.service';
import {
  DisclosureDraftDto,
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
 * J137. Capability and named-approver gated through the policy ports, never
 * role gated; every operation is refused until the release admits it.
 */
@ApiTags('Alumni Directory')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@ApiNotFoundResponse({ description: 'Not found' })
@Controller('alumni/directory-disclosure-policies')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
@Throttle({ medium: { limit: 30, ttl: 10_000 } })
export class AlumniDirectoryDisclosurePolicyController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ALUMNI_POLICY_AUDIT) private readonly audit: PolicyAuditWriter,
    @Inject(ALUMNI_POLICY_PORTS) private readonly ports: AlumniPolicyPorts,
  ) {}

  private get service() {
    return new AlumniDirectoryDisclosureService({
      prisma: this.prisma,
      audit: this.audit,
      ports: this.ports,
    });
  }

  private actor(req: PolicyRequest) {
    return policyActorFrom(req, this.ports, 'alumni.directory_disclosure');
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Draft a disclosure-policy version' })
  @ProjectedResponse(PolicyWriteResultDto, { created: true })
  async propose(
    @Req() req: PolicyRequest,
    @Body() body: DisclosureDraftDto,
  ): Promise<PolicyWriteResultDto> {
    return writeView(await this.service.propose(await this.actor(req), body));
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Publish a draft as a named approver' })
  @ProjectedResponse(PolicyWriteResultDto)
  async publish(
    @Req() req: PolicyRequest,
    @Param('id', ParseUUIDPipe) proposalId: string,
    @Body() body: PolicyDecisionDto,
  ): Promise<PolicyWriteResultDto> {
    const actor = await this.actor(req);
    return writeView(
      await this.service.publish(actor, { ...body, proposalId }),
    );
  }

  @Get()
  @ApiOperation({ summary: 'Drafts and publications (keyset, <=100)' })
  @ProjectedResponse(PolicyReceiptPageDto)
  async list(
    @Req() req: PolicyRequest,
    @Query() query: PolicyListQueryDto,
  ): Promise<PolicyReceiptPageDto> {
    return pageView(await this.service.list(await this.actor(req), query));
  }
}
