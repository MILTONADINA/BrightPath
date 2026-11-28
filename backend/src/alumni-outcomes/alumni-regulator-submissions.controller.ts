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
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ALUMNI_OUTCOMES_CAPABILITIES as CAP } from '../common/capabilities/alumni-outcomes.capabilities';
import {
  AlumniOutcomesActivationGuard,
  AlumniOutcomesOperation,
} from './alumni-outcomes-activation.guard';
import { resolveAlumniOutcomesContext } from './alumni-outcomes-scope.helper';
import { AlumniRegulatorSubmissionsService } from './alumni-regulator-submissions.service';
import {
  AlumniOutcomesRegulatorCorrectionDto,
  AlumniOutcomesRegulatorSubmissionDto,
} from './dto/alumni-outcomes-regulator.dto';
import { AlumniOutcomesCorrectionReceiptDto } from './dto/alumni-outcomes-response.dto';
import { AlumniOutcomesRegulatorSubmissionViewDto } from './dto/alumni-outcomes-command-response.dto';

const ROW = 'BP-BLUEPRINT-0731-001' as const;

@ApiTags('Alumni Outcomes')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED or not found' })
@Controller('alumni/outcomes/regulator-submissions')
@UseGuards(SupabaseGuard, RolesGuard, AlumniOutcomesActivationGuard)
export class AlumniRegulatorSubmissionsController {
  constructor(
    private readonly submissions: AlumniRegulatorSubmissionsService,
  ) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.REGULATOR_SUBMIT })
  @ApiOperation({
    summary: 'Submit to one regulator schema (versioned; exact authority)',
  })
  @ApiResponse({
    status: 201,
    type: AlumniOutcomesRegulatorSubmissionViewDto,
    description:
      'Submission recorded; duplicate dataset returns the same record',
  })
  submit(
    @Body() dto: AlumniOutcomesRegulatorSubmissionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = resolveAlumniOutcomesContext(req, dto.organization_id);
    return this.submissions.submit(ctx, dto);
  }

  @Post(':submissionId/corrections')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.REGULATOR_CORRECT })
  @ApiOperation({
    summary:
      'Record a correction receipt; the original submission is unchanged',
  })
  @ApiParam({ name: 'submissionId', format: 'uuid' })
  @ApiCreatedResponse({ type: AlumniOutcomesCorrectionReceiptDto })
  correct(
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @Body() dto: AlumniOutcomesRegulatorCorrectionDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniOutcomesCorrectionReceiptDto> {
    const ctx = resolveAlumniOutcomesContext(req, dto.organization_id);
    return this.submissions.correct(ctx, submissionId, dto);
  }
}
