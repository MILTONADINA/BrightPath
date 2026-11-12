import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { TranscriptActivationEvidenceService } from './transcript-activation-evidence.service';

/**
 * FR-026 / US-90.14: the pre-activation evidence report. Read-only; it writes nothing.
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
      'Pre-activation evidence set: each FR-026 case run in-process; blocked while any case is failed or not evidenced',
  })
  report() {
    return this.evidence.report();
  }
}
