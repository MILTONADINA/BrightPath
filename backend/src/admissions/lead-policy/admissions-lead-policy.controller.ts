import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  NamedLifecycleEndDto,
  NamedLifecycleEndViewDto,
  NamedLifecycleIntentDto,
  NamedLifecyclePageQueryDto,
  NamedLifecycleSchoolQueryDto,
} from '../../approver-grants/named-lifecycle.dto';
import { RequireMfaProof } from '../../auth/mfa-proof.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../../common/request-identity';
import { ProjectedResponse } from '../../common/validation/response-projection';
import {
  AdmissionsLeadPolicyDraftDto,
  AdmissionsLeadPolicyDraftPageDto,
  AdmissionsLeadPolicyDraftViewDto,
  AdmissionsLeadPolicyPageDto,
  AdmissionsLeadPolicyViewDto,
} from './admissions-lead-policy.dto';
import { AdmissionsLeadPolicyService } from './admissions-lead-policy.service';

type IdentityRequest = {
  user?: { sub?: string | null; tenant_id?: string | null };
};

const actorOf = (req: IdentityRequest) => ({
  tenantId: requestTenantId(req),
  actorId: requestGrantPrincipalId(req),
});

@ApiTags('Admissions')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Named approver required' })
@Controller('admissions/lead-policies')
@UseGuards(SupabaseGuard)
export class AdmissionsLeadPolicyController {
  constructor(private readonly policies: AdmissionsLeadPolicyService) {}

  @Post('drafts')
  @RequireMfaProof()
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ProjectedResponse(AdmissionsLeadPolicyDraftViewDto, { created: true })
  draft(
    @Req() req: IdentityRequest,
    @Body() dto: AdmissionsLeadPolicyDraftDto,
  ) {
    return this.policies.draft(actorOf(req), dto);
  }

  @Post('drafts/:id/publish')
  @RequireMfaProof()
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ProjectedResponse(AdmissionsLeadPolicyViewDto, { created: true })
  publish(
    @Req() req: IdentityRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() school: NamedLifecycleSchoolQueryDto,
    @Body() dto: NamedLifecycleIntentDto,
  ) {
    const actor = actorOf(req);
    return this.policies.publish(actor, id, school.organization_id, dto);
  }

  @Post(':id/end')
  @RequireMfaProof()
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ProjectedResponse(NamedLifecycleEndViewDto, { created: true })
  end(
    @Req() req: IdentityRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() school: NamedLifecycleSchoolQueryDto,
    @Body() dto: NamedLifecycleEndDto,
  ) {
    const actor = actorOf(req);
    return this.policies.end(actor, id, school.organization_id, dto);
  }

  @Get('drafts')
  @ProjectedResponse(AdmissionsLeadPolicyDraftPageDto)
  drafts(
    @Req() req: IdentityRequest,
    @Query() query: NamedLifecyclePageQueryDto,
  ) {
    return this.policies.listDrafts(actorOf(req), query);
  }

  @Get()
  @ProjectedResponse(AdmissionsLeadPolicyPageDto)
  list(
    @Req() req: IdentityRequest,
    @Query() query: NamedLifecyclePageQueryDto,
  ) {
    return this.policies.list(actorOf(req), query);
  }
}
