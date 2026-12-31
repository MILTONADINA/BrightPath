import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { ACADEMIC_PUBLICATION_THROTTLES } from './academic-publication-access';
import type { AcademicPublicationRequest } from './academic-publication-actor.helper';
import { admitAcademicPolicy } from './academic-publication-policy-actor.helper';
import {
  policyIntentId,
  type RequestHeaders,
} from './academic-publication-policy-intent.helper';
import { AcademicPublicationPolicyService } from './academic-publication-policy.service';
import { AcademicPublicationPolicyDraftDto } from './dto/academic-publication-policy.dto';
import {
  AcademicPublicationPolicyCurrentDto,
  AcademicPublicationPolicyPendingDto,
  AcademicPublicationPolicyResponseDto,
  AcademicPublicationPolicyTemplateDto,
} from './dto/academic-publication-policy-response.dto';
import { ProjectedResponse } from '../common/validation/response-projection';

@ApiTags('Academic Publication')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({
  description: 'Current school administrator grant required',
})
@ApiConflictResponse({ description: 'ACADEMIC.POLICY.CONFLICT' })
@ApiUnprocessableEntityResponse({
  description: 'ACADEMIC.POLICY.STAGE_UNAVAILABLE_V1',
})
@Controller('academic-publication/policy')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-ASSESSMENT-POLICY-001')
@Throttle(ACADEMIC_PUBLICATION_THROTTLES.lifecycle)
export class AcademicPublicationPolicyController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policies: AcademicPublicationPolicyService,
  ) {}

  @Get('current')
  @ApiOperation({
    summary:
      'Read the current signed school publication policy, or explicit null',
  })
  @ProjectedResponse(AcademicPublicationPolicyCurrentDto)
  async current(@Req() req: AcademicPublicationRequest) {
    return this.policies.current(await admitAcademicPolicy(this.prisma, req));
  }

  @Get('template')
  @ApiOperation({
    summary: 'Read v1 prefill only; never stores or signs policy (D3/LB-07)',
  })
  @ProjectedResponse(AcademicPublicationPolicyTemplateDto)
  async template(@Req() req: AcademicPublicationRequest) {
    await admitAcademicPolicy(this.prisma, req);
    return this.policies.template();
  }

  @Get('drafts/pending')
  @ApiOperation({
    summary:
      'Read the unsigned draft awaiting a second signer, or explicit null',
  })
  @ProjectedResponse(AcademicPublicationPolicyPendingDto)
  async pending(@Req() req: AcademicPublicationRequest) {
    return this.policies.pendingDraft(
      await admitAcademicPolicy(this.prisma, req),
    );
  }

  @Post('drafts')
  @ApiOperation({
    summary:
      'Record an unsigned school assessment policy version (BP-ASSESSMENT-POLICY-001)',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(AcademicPublicationPolicyResponseDto, { created: true })
  async draft(
    @Req() req: AcademicPublicationRequest,
    @Body() dto: AcademicPublicationPolicyDraftDto,
    @Headers() headers: RequestHeaders,
  ) {
    return this.policies.draft(
      await admitAcademicPolicy(this.prisma, req),
      dto,
      policyIntentId(headers),
    );
  }

  @Post('drafts/:id/sign')
  @ApiOperation({
    summary:
      'Sign school policy and atomically supersede prior signed version (BP-ASSESSMENT-POLICY-001)',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(AcademicPublicationPolicyResponseDto, { created: true })
  @ApiNotFoundResponse({
    description: 'ACADEMIC.POLICY.NOT_FOUND (unknown or other school)',
  })
  async sign(
    @Req() req: AcademicPublicationRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers() headers: RequestHeaders,
  ) {
    return this.policies.sign(
      await admitAcademicPolicy(this.prisma, req),
      id,
      policyIntentId(headers),
    );
  }
}
