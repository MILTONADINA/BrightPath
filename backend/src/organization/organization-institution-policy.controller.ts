import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  StoredSchoolCapability,
  StoredSchoolCapabilityGuard,
} from '../auth/role-grants/stored-school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { INSTITUTION_SETUP_CAPABILITIES as CAP } from '../common/capabilities/institution-model-setup.capabilities';
import { OrganizationInstitutionPolicyService } from './organization-institution-policy.service';
import { setupActorOf } from './organization-institutions-scope.helper';
import {
  InstitutionModelKeysetQueryDto,
  InstitutionModelPolicyPageDto,
} from './dto/organization-institutions.dto';

/** Feature 62 FR-005: versioned per-institution policy and its history. */
@ApiTags('Organization institutions')
@Controller('organization/institutions/:id/policy')
@UseGuards(SupabaseGuard, StoredSchoolCapabilityGuard)
export class OrganizationInstitutionPolicyController {
  constructor(private readonly policy: OrganizationInstitutionPolicyService) {}

  @Get('history')
  @StoredSchoolCapability(CAP.POLICY_READ)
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
