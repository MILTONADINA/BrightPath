import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { EXAM_ADMIN_ROLES } from './university-exams.roles';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityExamVenueEvidenceService } from './university-exam-venue-evidence.service';
import { RecordVenueEvidenceDto } from './dto/university-exam-venue-evidence.dto';
import { RequiresExamCapability } from './university-exam-capability.guard';
import {
  UniversityExamVenueEvidenceView,
  UniversityExamVenueEvidenceWithdrawalView,
} from './dto/university-exam-schedule-response.dto';

/** FR-009 venue safety evidence (record and withdraw). */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams/venues')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamVenueEvidenceController {
  constructor(private readonly evidence: UniversityExamVenueEvidenceService) {}

  @Post(':id/evidence')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_CONFIG_ADMINISTER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Record accessibility, safety, power or equipment evidence for a venue',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamVenueEvidenceView,
    description: 'Evidence recorded',
  })
  @ApiResponse({ status: 404, description: 'Venue not found for tenant' })
  recordEvidence(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordVenueEvidenceDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.evidence.recordEvidence(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }

  @Post('evidence/:evidenceId/withdraw')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_CONFIG_ADMINISTER')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Withdraw venue evidence (recorded, never deleted)',
  })
  @ApiResponse({
    status: 200,
    type: UniversityExamVenueEvidenceWithdrawalView,
    description: 'Evidence withdrawn',
  })
  @ApiResponse({ status: 409, description: 'Not found or already withdrawn' })
  withdrawEvidence(
    @Param('evidenceId', ParseUUIDPipe) evidenceId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.evidence.withdrawEvidence(
      universityAuthorizationContext(req),
      evidenceId,
    );
  }
}
