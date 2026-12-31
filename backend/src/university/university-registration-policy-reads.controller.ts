import { Controller, Get, Param, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  RegistrationPolicyDraftListQueryDto,
  RegistrationPolicyDraftPageDto,
  RegistrationPolicyParamsDto,
  RegistrationPolicyQueryDto,
  RegistrationPolicyVersionParamsDto,
  RegistrationPolicyViewDto,
  RegistrationProgrammeKeyPageDto,
  RegistrationProgrammeKeyQueryDto,
} from './dto/university-registration-policy.dto';
import { UniversityPolicyLifecycleService } from './registration-policies/policy-lifecycle.service';
import { UniversityPolicyQueriesService } from './registration-policies/policy-queries.service';
import { registrationPolicyActor } from './university-registration-policy-actor.helper';
import { registrationPolicyView } from './university-registration-policy-view.helper';

@ApiTags('University registration policy lifecycles')
@ApiBearerAuth('supabase-jwt')
@Controller('university/governance/registration-policies')
@UseGuards(SupabaseGuard)
export class UniversityRegistrationPolicyReadsController {
  constructor(
    private readonly lifecycle: UniversityPolicyLifecycleService,
    private readonly queries: UniversityPolicyQueriesService,
  ) {}

  @Get('programme-keys')
  @ApiOperation({ summary: 'List the programme keys a policy can name' })
  @ApiOkResponse({ type: RegistrationProgrammeKeyPageDto })
  @ProjectResponseOnto(RegistrationProgrammeKeyPageDto)
  programmeKeys(
    @Query() query: RegistrationProgrammeKeyQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.queries.programmeKeys(
      registrationPolicyActor(req),
      query.limit ?? 100,
      query.cursor,
    );
  }

  @Get(':family/drafts')
  @ApiOperation({ summary: 'List the drafts that can be published' })
  @ApiOkResponse({ type: RegistrationPolicyDraftPageDto })
  @ProjectResponseOnto(RegistrationPolicyDraftPageDto)
  async drafts(
    @Param() { family }: RegistrationPolicyParamsDto,
    @Query() query: RegistrationPolicyDraftListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const actor = registrationPolicyActor(req);
    const { rows, ...page } = await this.queries.drafts(
      actor,
      family,
      query.programme_key ?? '',
      query.limit ?? 50,
      query.cursor,
    );
    return {
      ...page,
      data: rows.map((row) => ({
        ...registrationPolicyView(row),
        reason: row.reason,
        effective_from: row.effective_from.toISOString(),
        effective_to: row.effective_to.toISOString(),
        drafted_by_you: row.actor_id === actor.userId,
      })),
    };
  }

  @Get(':family/current')
  @ApiOperation({ summary: 'Read the policy in force for a new evaluation' })
  @ApiOkResponse({ type: RegistrationPolicyViewDto })
  @ProjectResponseOnto(RegistrationPolicyViewDto)
  async current(
    @Param() { family }: RegistrationPolicyParamsDto,
    @Query() query: RegistrationPolicyQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return registrationPolicyView(
      await this.lifecycle.current(registrationPolicyActor(req), {
        family,
        programme_key: query.programme_key ?? '',
      }),
    );
  }

  @Get(':family/versions/:id')
  @ApiOperation({ summary: 'Read one exact publication' })
  @ApiOkResponse({ type: RegistrationPolicyViewDto })
  @ProjectResponseOnto(RegistrationPolicyViewDto)
  async version(
    @Param() { family, id }: RegistrationPolicyVersionParamsDto,
    @Query() query: RegistrationPolicyQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return registrationPolicyView(
      await this.lifecycle.bound(
        registrationPolicyActor(req),
        { family, programme_key: query.programme_key ?? '' },
        id,
      ),
    );
  }
}
