import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  ALUMNI_OEC_GRANT_RESOLVER,
  type AlumniOecGrantResolver,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  AlumniOecFlagGate,
  AlumniOecReleaseGuard,
} from '../alumni/alumni-oec-release.guard';
import {
  RequiresFundGrant,
  ValidateFundWrite,
  resolveFundActor,
  RestrictedFundStepUpGuard,
} from './restricted-fund-access.helper';
import { freeOnRefusal } from './restricted-fund-write.helper';
import { RestrictedFundsService } from './restricted-funds.service';
import {
  RestrictedFundDraftDto,
  RestrictedFundListQueryDto,
  RestrictedFundPageView,
  RestrictedFundReadQueryDto,
  RestrictedFundDetailView,
  RestrictedFundUpdateDto,
  RestrictedFundVersionDto,
  RestrictedFundView,
} from './dto/restricted-fund.dto';

@ApiTags('Finance restricted funds')
@ApiBearerAuth('supabase-jwt')
@Controller('finance/restricted-funds')
@UseGuards(SupabaseGuard, AlumniOecReleaseGuard, RestrictedFundStepUpGuard)
@AlumniOecFlagGate('alumni.fundalloc.enabled')
@Throttle({ medium: { limit: 30, ttl: 10_000 } })
export class RestrictedFundsController {
  constructor(
    private readonly funds: RestrictedFundsService,
    @Inject(ALUMNI_OEC_GRANT_RESOLVER)
    private readonly grants: AlumniOecGrantResolver,
  ) {}

  private actor(req: RoleScopedRequest, organizationId: string) {
    return resolveFundActor(req, organizationId, this.grants);
  }

  @Post()
  @ValidateFundWrite(RestrictedFundDraftDto)
  @RequiresFundGrant('finance.fund.allocate')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Draft a restricted fund' })
  @ProjectedResponse(RestrictedFundView, { created: true })
  draft(@Body() body: RestrictedFundDraftDto, @Req() req: RoleScopedRequest) {
    return freeOnRefusal(async () =>
      this.funds.draft(await this.actor(req, body.organization_id), body),
    );
  }

  @Patch(':id')
  @ValidateFundWrite(RestrictedFundUpdateDto)
  @RequiresFundGrant('finance.fund.allocate')
  @ApiOperation({ summary: 'Edit my own draft' })
  @ProjectedResponse(RestrictedFundView)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RestrictedFundUpdateDto,
    @Req() req: RoleScopedRequest,
  ) {
    return freeOnRefusal(async () => {
      const actor = await this.actor(req, body.organization_id);
      return this.funds.update(actor, id, body);
    });
  }

  @Post(':id/approve')
  @ValidateFundWrite(RestrictedFundVersionDto)
  @RequiresFundGrant('finance.fund.correct')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve a draft as a second person' })
  @ProjectedResponse(RestrictedFundView)
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RestrictedFundVersionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return freeOnRefusal(async () => {
      const actor = await this.actor(req, body.organization_id);
      return this.funds.approve(actor, id, body.expected_version);
    });
  }

  @Post(':id/close')
  @ValidateFundWrite(RestrictedFundVersionDto)
  @RequiresFundGrant('finance.fund.correct')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Close a fund to new allocations' })
  @ProjectedResponse(RestrictedFundView)
  close(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RestrictedFundVersionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return freeOnRefusal(async () => {
      const actor = await this.actor(req, body.organization_id);
      return this.funds.close(actor, id, body.expected_version);
    });
  }

  @Get()
  @RequiresFundGrant('finance.fund.allocate', 'finance.fund.correct')
  @ApiOperation({ summary: 'Restricted funds (keyset, <=100)' })
  @ProjectedResponse(RestrictedFundPageView)
  async list(
    @Query() query: RestrictedFundListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.funds.list(await this.actor(req, query.organization_id), query);
  }

  @Get(':id')
  @RequiresFundGrant('finance.fund.allocate', 'finance.fund.correct')
  @ApiOperation({ summary: 'One restricted fund' })
  @ProjectedResponse(RestrictedFundDetailView)
  async read(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: RestrictedFundReadQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const actor = await this.actor(req, query.organization_id);
    return this.funds.read(actor, id, query);
  }
}
