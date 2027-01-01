import {
  Body,
  ConflictException,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  StoredSchoolCapability,
  StoredSchoolCapabilityGuard,
} from '../auth/role-grants/stored-school-capability.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  TertiaryPolicyListQueryDto,
  TertiaryPublishPolicyDto,
} from './dto/tertiary-policy.dto';
import { beforeEffect } from './tertiary-authority.helper';
import { TertiaryPolicyService } from './tertiary-policy.service';
import { tertiaryActor } from './tertiary-scope.helper';
import { TERTIARY_STAFF_THROTTLE } from './tertiary-throttle';
import { TertiaryPolicyPageView } from './dto/tertiary-admission-response.dto';

const SECOND_PERSON =
  'Draft at POST /tertiary/policy-drafts; another person publishes at POST /tertiary/policy-drafts/{id}/publication.';

/** Versioned tertiary policies; no policy exists until a school publishes one. */
@ApiTags('Tertiary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tertiary/policies')
@UseGuards(SupabaseGuard, StoredSchoolCapabilityGuard)
export class TertiaryPolicyController {
  constructor(private readonly policies: TertiaryPolicyService) {}

  @Post()
  @StoredSchoolCapability('tertiary.policy.publish')
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary: 'Refused: a policy is published by a second person',
    deprecated: true,
  })
  @ApiResponse({ status: 409, description: SECOND_PERSON })
  publish(@Body() _dto: TertiaryPublishPolicyDto): never {
    throw beforeEffect(new ConflictException(SECOND_PERSON));
  }

  @Get()
  @StoredSchoolCapability('tertiary.policy.publish')
  @ApiOperation({
    summary: 'List tertiary policy versions (keyset, limit <= 100)',
  })
  @ApiOkResponse({
    type: TertiaryPolicyPageView,
    description: 'Policy versions page',
  })
  list(
    @Req() req: RoleScopedRequest,
    @Query() query: TertiaryPolicyListQueryDto,
  ) {
    return this.policies.list(tertiaryActor(req), query);
  }
}
