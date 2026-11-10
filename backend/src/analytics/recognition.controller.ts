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
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { analyticsAccessContext } from './analytics-access-scope.helper';
import { CorrectRecognitionAwardDto } from './dto/recognition.dto';
import { RecognitionAwardsService } from './recognition-awards.service';

/** Awarding capability. Approval is a separate capability (FR-008 separation of duties). */
const AWARD_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
] as const;

/**
 * FR-010: appends a corrected award version. The school of the award is read
 * tenant-scoped, the caller must hold authority in that school, and the service
 * then predicates the same tenant and school on every store call.
 */
@ApiTags('Recognition')
@ApiBearerAuth('supabase-jwt')
@Controller('recognition')
@UseGuards(SupabaseGuard, RolesGuard)
export class RecognitionController {
  constructor(
    private readonly awards: RecognitionAwardsService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('awards/:awardId/corrections')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...AWARD_ROLES)
  @ApiOperation({
    summary:
      'Append a corrected recognition award version (prior versions kept)',
  })
  @ApiParam({ name: 'awardId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Corrected version appended' })
  @ApiResponse({ status: 403, description: 'Caller not scoped to the school' })
  @ApiResponse({ status: 404, description: 'Award not found in scope' })
  @ApiResponse({ status: 409, description: 'Stale version or reused intent' })
  async correctAward(
    @Param('awardId', ParseUUIDPipe) awardId: string,
    @Body() dto: CorrectRecognitionAwardDto,
    @Req() req: RoleScopedRequest,
  ) {
    const context = analyticsAccessContext(req);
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
