import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { TranscriptActivationEvidenceService } from './transcript-activation-evidence.service';

/** FR-027: the operator and user recovery of one evidence case. */
export class Feature90ActivationCaseRecoveryDto {
  @ApiProperty() operator!: string;
  @ApiProperty() user!: string;
}

/** FR-026 / FR-027: one evidence case with its catalogue definition. */
export class Feature90ActivationEvidenceCaseDto {
  @ApiProperty() code!: string;
  @ApiProperty({ enum: ['passed', 'failed', 'not_evidenced'] })
  status!: 'passed' | 'failed' | 'not_evidenced';
  @ApiProperty() detail!: string;
  @ApiProperty({ description: 'Expected authoritative result or denial' })
  expected!: string;
  @ApiProperty({ description: 'Observable signal' }) signal!: string;
  @ApiProperty() containment!: string;
  @ApiProperty({ type: Feature90ActivationCaseRecoveryDto })
  recovery!: Feature90ActivationCaseRecoveryDto;
}

export class Feature90ActivationEvidenceReportDto {
  @ApiProperty({ enum: ['ready', 'blocked'] }) status!: 'ready' | 'blocked';
  @ApiProperty({
    description:
      'True only when every case passed; official issuance is refused otherwise',
  })
  issuance_enabled!: boolean;
  @ApiProperty({ type: [Feature90ActivationEvidenceCaseDto] })
  blocking!: Feature90ActivationEvidenceCaseDto[];
  @ApiProperty({ type: [Feature90ActivationEvidenceCaseDto] })
  cases!: Feature90ActivationEvidenceCaseDto[];
}

/**
 * FR-026 / US-90.14 / FR-027: the pre-activation evidence report. Read-only; it writes
 * nothing. Official issuance consults the same evidence and is refused while blocked.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class TranscriptActivationEvidenceController {
  constructor(private readonly evidence: TranscriptActivationEvidenceService) {}

  @Get('transcript-activation-evidence')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.REGISTRAR,
    UserRole.DIRECTOR_OF_STUDIES,
  )
  @ApiOperation({
    summary:
      'Pre-activation evidence set: each FR-026 case run in-process with its FR-027 expected result, signal, containment and recovery; blocked (and official issuance refused) while any case is failed or not evidenced',
  })
  @ApiOkResponse({ type: Feature90ActivationEvidenceReportDto })
  report(): Promise<Feature90ActivationEvidenceReportDto> {
    return this.evidence.report();
  }
}
