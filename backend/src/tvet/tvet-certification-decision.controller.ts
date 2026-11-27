import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  InstitutionRulesCapabilityGuard,
  RequireInstitutionRulesCapability,
} from '../institution-rules/institution-rules-capability.guard';
import {
  InstitutionRulesRequest,
  requireIdempotencyKey,
  rulesContextOf,
} from '../institution-rules/institution-rules-scope.helper';
import {
  InstitutionRulesCertificationDecisionDto,
  InstitutionRulesCertificationDecisionResponseDto,
} from './dto/tvet-certification-decision.dto';
import { TvetCertificationDecisionService } from './tvet-certification-decision.service';

/**
 * Feature 62 FR-007: record a competency assessment's certification decision
 * under an exact certification rule version. Capability-gated and
 * deny-by-default (OWNER-GRANT-001: no grant source is bound), and behind the
 * global ReleaseAdmissionGuard like every institution-rules route.
 */
@ApiTags('Institution rules (programmes)')
@ApiForbiddenResponse({ description: 'INSTITUTION.RULES_CAPABILITY.REQUIRED' })
@ApiNotFoundResponse({ description: 'Leaf or assessment not in scope' })
@ApiBearerAuth('supabase-jwt')
@Controller()
@UseGuards(SupabaseGuard, InstitutionRulesCapabilityGuard)
export class TvetCertificationDecisionController {
  constructor(private readonly decisions: TvetCertificationDecisionService) {}

  @Post('tvet/competency-assessments/:id/certification-decision')
  @RequireInstitutionRulesCapability('tvet.certification_decision.record')
  @ApiOperation({
    summary:
      'Decide certification for one assessment under the exact certification rule version of its programme',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'Competency assessment id',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse({
    type: InstitutionRulesCertificationDecisionResponseDto,
  })
  @ApiConflictResponse({
    description:
      'INSTITUTION.RULE_VERSION.CONFLICT or INSTITUTION.RULE_INTENT.CONFLICT',
  })
  @ApiUnprocessableEntityResponse({
    description: 'INSTITUTION.AUTHORITY.REQUIRED or INSTITUTION.RULE.INVALID',
  })
  record(
    @Req() req: InstitutionRulesRequest,
    @Param('id', new ParseUUIDPipe()) assessmentId: string,
    @Body() dto: InstitutionRulesCertificationDecisionDto,
  ): Promise<InstitutionRulesCertificationDecisionResponseDto> {
    requireIdempotencyKey(req);
    return this.decisions.record(
      rulesContextOf(req, dto.organization_id),
      assessmentId,
      dto,
    );
  }
}
