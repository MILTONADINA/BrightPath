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
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  ALUMNI_OEC_GRANT_RESOLVER,
  type AlumniOecGrantResolver,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  AlumniOecFlagGate,
  AlumniOecReleaseGuard,
} from '../alumni/alumni-oec-release.guard';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import {
  resolveFundActor,
  RestrictedFundStepUpGuard,
} from './restricted-fund-access.helper';
import { RestrictedFundsService } from './restricted-funds.service';
import {
  RestrictedFundDraftDto,
  RestrictedFundListQueryDto,
  RestrictedFundPageView,
  RestrictedFundSchoolDto,
  RestrictedFundUpdateDto,
  RestrictedFundVersionDto,
  RestrictedFundView,
} from './dto/restricted-fund.dto';

@ApiTags('Finance restricted funds')
@ApiBearerAuth('supabase-jwt')
@Controller('finance/restricted-funds')
@UseGuards(
  SupabaseGuard,
  RolesGuard,
  AlumniOecReleaseGuard,
  RestrictedFundStepUpGuard,
)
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
  @AdmitsSchoolGrant('finance.fund.allocate')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.BURSAR, UserRole.FINANCE)
  @ApiOperation({ summary: 'Draft a restricted fund' })
  @ProjectedResponse(RestrictedFundView, { created: true })
  async draft(
    @Body() body: RestrictedFundDraftDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.funds.draft(await this.actor(req, body.organization_id), body);
  }

  @Patch(':id')
  @AdmitsSchoolGrant('finance.fund.allocate')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.BURSAR, UserRole.FINANCE)
  @ApiOperation({ summary: 'Edit my own draft' })
  @ProjectedResponse(RestrictedFundView)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RestrictedFundUpdateDto,
    @Req() req: RoleScopedRequest,
  ) {
    const actor = await this.actor(req, body.organization_id);
    return this.funds.update(actor, id, body);
  }

  @Post(':id/approve')
  @AdmitsSchoolGrant('finance.fund.correct')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.BURSAR, UserRole.FINANCE)
  @ApiOperation({ summary: 'Approve a draft as a second person' })
  @ProjectedResponse(RestrictedFundView)
  async approve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RestrictedFundVersionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const actor = await this.actor(req, body.organization_id);
    return this.funds.approve(actor, id, body.expected_version);
  }

  @Post(':id/close')
  @AdmitsSchoolGrant('finance.fund.correct')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.BURSAR, UserRole.FINANCE)
  @ApiOperation({ summary: 'Close a fund to new allocations' })
  @ProjectedResponse(RestrictedFundView)
  async close(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RestrictedFundVersionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const actor = await this.actor(req, body.organization_id);
    return this.funds.close(actor, id, body.expected_version);
  }

  @Get()
  @AdmitsSchoolGrant('finance.fund.allocate')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.BURSAR, UserRole.FINANCE)
  @ApiOperation({ summary: 'Restricted funds (keyset, <=100)' })
  @ProjectedResponse(RestrictedFundPageView)
  async list(
    @Query() query: RestrictedFundListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.funds.list(await this.actor(req, query.organization_id), query);
  }

  @Get(':id')
  @AdmitsSchoolGrant('finance.fund.allocate')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.BURSAR, UserRole.FINANCE)
  @ApiOperation({ summary: 'One restricted fund' })
  @ProjectedResponse(RestrictedFundView)
  async read(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: RestrictedFundSchoolDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.funds.read(await this.actor(req, query.organization_id), id);
  }
}
