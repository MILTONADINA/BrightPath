import { replayDuty } from './tertiary-replay.helper';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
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
  TertiaryPolicyView,
  TertiaryPublishPolicyDto,
} from './dto/tertiary-policy.dto';
import { TertiaryPolicyService } from './tertiary-policy.service';
import { tertiaryActor } from './tertiary-scope.helper';
import { TERTIARY_STAFF_THROTTLE } from './tertiary-throttle';
import { TertiaryPolicyPageView } from './dto/tertiary-admission-response.dto';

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
  @HttpCode(HttpStatus.CREATED)
  @StoredSchoolCapability('tertiary.policy.publish')
  @replayDuty('tertiary.policy.publish')
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Publish a versioned tertiary policy (supersedes the previous version)',
  })
  @ApiCreatedResponse({ type: TertiaryPolicyView })
  publish(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryPublishPolicyDto,
  ) {
    return this.policies.publish(tertiaryActor(req), dto);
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
