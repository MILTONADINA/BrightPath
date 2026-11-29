import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  AnalyticsCapabilityGuard,
  CapabilityScopedRequest,
  RequiresCapability,
} from './analytics-capability.guard';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { capabilityAccessContext } from './analytics-capability-context.helper';
import { assertCapabilityStudentAccess } from './analytics-capability-student.helper';
import {
  CorrectRecognitionAwardDto,
  PublishRecognitionAwardDto,
} from './dto/recognition.dto';
import { RecognitionAwardsService } from './recognition-awards.service';
import { RecognitionAwardRefView } from './dto/recognition-response.dto';

/**
 * FR-010: appends a corrected award version. The school of the award is read
 * tenant-scoped, the caller must hold authority in that school, and the service
 * then predicates the same tenant and school on every store call.
 */
@ApiTags('Recognition')
@ApiBearerAuth('supabase-jwt')
@Controller('recognition')
@UseGuards(SupabaseGuard, AnalyticsCapabilityGuard)
export class RecognitionController {
  constructor(
    private readonly awards: RecognitionAwardsService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('awards')
  @HttpCode(HttpStatus.CREATED)
  @RequiresCapability('recognition.award.publish')
  @ApiOperation({
    summary: 'Award a learner under an approved recognition definition',
  })
  @ApiResponse({
    status: 201,
    type: RecognitionAwardRefView,
    description: 'Award published or replayed',
  })
  @ApiResponse({ status: 403, description: 'Caller not scoped to the school' })
  @ApiResponse({ status: 404, description: 'Learner not found in scope' })
  @ApiResponse({ status: 409, description: 'Consent stale or intent reused' })
  @ApiResponse({ status: 422, description: 'Definition not approved' })
  async publishAward(
    @Body() dto: PublishRecognitionAwardDto,
    @Req() req: CapabilityScopedRequest,
  ) {
    const context = capabilityAccessContext(req);
    // The learner's school is the award school; the caller must cover it.
    const student = await assertCapabilityStudentAccess(this.prisma, {
      tenantId: context.tenantId,
      userId: context.userId,
      studentId: dto.studentRef,
      scope: context.organizationScope,
    });
    return this.awards.publishAward(
      { tenantId: context.tenantId, organizationId: student.organization_id },
      req.user.sub,
      {
        intentId: dto.intent_id,
        definitionId: dto.definitionId,
        studentId: dto.studentRef,
      },
      new Date(),
    );
  }

  @Post('awards/:awardId/corrections')
  @HttpCode(HttpStatus.CREATED)
  @RequiresCapability('recognition.award.correct')
  @ApiOperation({
    summary:
      'Append a corrected recognition award version (prior versions kept)',
  })
  @ApiParam({ name: 'awardId', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: RecognitionAwardRefView,
    description: 'Corrected version appended',
  })
  @ApiResponse({ status: 403, description: 'Caller not scoped to the school' })
  @ApiResponse({ status: 404, description: 'Award not found in scope' })
  @ApiResponse({ status: 409, description: 'Stale version or reused intent' })
  async correctAward(
    @Param('awardId', ParseUUIDPipe) awardId: string,
    @Body() dto: CorrectRecognitionAwardDto,
    @Req() req: CapabilityScopedRequest,
  ) {
    const context = capabilityAccessContext(req);
    const award = await this.prisma.recognition_awards.findFirst({
      where: { id: awardId, tenant_id: context.tenantId },
      select: { organization_id: true },
    });
    if (!award) {
      throw new NotFoundException({ code: 'RECOGNITION_AWARD_NOT_FOUND' });
    }
    assertScopeCoversOrganization(
      context.organizationScope,
      award.organization_id,
      'that school',
    );
    return this.awards.correctAward(
      { tenantId: context.tenantId, organizationId: award.organization_id },
      req.user.sub,
      awardId,
      { intentId: dto.intent_id, reason: dto.reason },
      new Date(),
    );
  }
}
