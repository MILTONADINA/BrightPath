import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { INSTITUTION_SETUP_ROUTE_ROLES } from '../common/capabilities/institution-model-setup.capabilities';
import { OrganizationInstitutionPolicyService } from './organization-institution-policy.service';
import {
  requireIdempotencyKey,
  setupActorOf,
} from './organization-institutions-scope.helper';
import {
  InstitutionModelKeysetQueryDto,
  InstitutionModelPolicyPageDto,
  InstitutionModelPolicyVersionResponseDto,
  InstitutionModelPublishPolicyDto,
} from './dto/organization-institutions.dto';

/** Feature 62 FR-005: versioned per-institution policy and its history. */
@ApiTags('Organization institutions')
@Controller('organization/institutions/:id/policy')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...INSTITUTION_SETUP_ROUTE_ROLES)
export class OrganizationInstitutionPolicyController {
  constructor(private readonly policy: OrganizationInstitutionPolicyService) {}

  @Put()
  @ApiParam({ name: 'id', format: 'uuid', description: 'Leaf organization id' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description:
      'Bound to intent_id; a reused key with a different body answers 409.',
  })
  @ApiOperation({
    summary:
      'Publish a new immutable policy version (age, guardian, calendar, grading, attendance); 422 POLICY_INCOMPLETE names the missing element',
  })
  @ApiOkResponse({ type: InstitutionModelPolicyVersionResponseDto })
  @ApiUnprocessableEntityResponse({
    description:
      'POLICY_INCOMPLETE with details.missing listing each missing element or field',
  })
  publish(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: InstitutionModelPublishPolicyDto,
    @Headers('idempotency-key') key?: string,
    @Headers('x-idempotency-key') legacyKey?: string,
  ) {
    return this.policy.publish(
      setupActorOf(req),
      id,
      dto,
      requireIdempotencyKey(key ?? legacyKey),
    );
  }

  @Get('history')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Policy version history (keyset, limit <= 100)' })
  @ApiOkResponse({ type: InstitutionModelPolicyPageDto })
  history(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: InstitutionModelKeysetQueryDto,
  ) {
    return this.policy.history(setupActorOf(req), id, query);
  }
}
