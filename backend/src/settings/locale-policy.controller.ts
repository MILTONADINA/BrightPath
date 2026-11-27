import { Controller, Get, Query, Request, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  LocalePolicyAdmissionGuard,
  LocalePolicyOperation,
} from '../locale-policy/locale-policy-admission.guard';
import { LocalePolicyCapabilityGuard } from '../locale-policy/locale-policy-capability.guard';
import { schoolInstitutionType } from '../locale-policy/locale-policy-level-structure.helper';
import {
  assertSchoolInScope,
  localePolicyActor,
  type LocalePolicyRequest,
} from '../locale-policy/locale-policy-request';
import { PrismaService } from '../prisma/prisma.service';
import {
  LocalePolicyViewDto,
  LocalePolicyViewQueryDto,
} from './dto/locale-policy.dto';
import {
  resolveJurisdiction,
  toJurisdictionDto,
  variantsForInstitution,
} from './locale-policy.helper';

/**
 * Locale/country settings view (FR-009, FR-010), relative to /api/v1: the
 * school's server-derived institution type, the tenant's jurisdiction profile
 * and the variants catalogued for that institution type with availability.
 * Read-only; jurisdiction never comes from the request.
 */
@ApiTags('Locale Policy')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Capability missing for this school' })
@ApiNotFoundResponse({
  description:
    'RELEASE.OPERATION.DISABLED, or school not visible (identical body)',
})
@Controller('settings/locale-policy')
@UseGuards(
  LocalePolicyAdmissionGuard,
  SupabaseGuard,
  LocalePolicyCapabilityGuard,
)
export class LocalePolicySettingsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @LocalePolicyOperation('LOCALE_POLICY_READ')
  @ApiOperation({
    summary: 'Jurisdiction profile and curriculum variants for one school',
  })
  @ApiOkResponse({ type: LocalePolicyViewDto })
  async view(
    @Request() req: LocalePolicyRequest,
    @Query() query: LocalePolicyViewQueryDto,
  ): Promise<LocalePolicyViewDto> {
    const actor = localePolicyActor(req);
    assertSchoolInScope(actor.scope, query.organization_id);
    const institutionType = await schoolInstitutionType(
      this.prisma,
      actor.tenantId,
      query.organization_id,
    );
    const [profile, catalogue] = await Promise.all([
      resolveJurisdiction(this.prisma, actor.tenantId),
      variantsForInstitution(this.prisma, institutionType),
    ]);
    return {
      organization_id: query.organization_id,
      institution_type: institutionType,
      jurisdiction: toJurisdictionDto(profile),
      variants: catalogue.variants,
      variants_truncated: catalogue.truncated,
    };
  }
}
