import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityExamModeCustodyService } from './university-exam-mode-custody.service';
import { RecordModeCustodyProfileDto } from './dto/university-exam-mode-custody.dto';
import { RequiresExamCapability } from './university-exam-capability.guard';
import { UniversityExamModeCustodyProfileView } from './dto/university-exam-integrity-response.dto';

/** A mode's custody and recovery rules are an institutional decision: senior authority only (FR-016). */
const CUSTODY_PROFILE_ROLES = [
  UserRole.VICE_CHANCELLOR,
  UserRole.DEAN,
] as const;

@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams/mode-custody-profiles')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamModeCustodyController {
  constructor(private readonly custody: UniversityExamModeCustodyService) {}

  @Post()
  @Roles(...CUSTODY_PROFILE_ROLES)
  @RequiresExamCapability('EXAM_CONFIG_ADMINISTER')
  @ApiOperation({
    summary:
      'Record the custody, identity, timing, submission and recovery profile for one exam mode (FR-016)',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamModeCustodyProfileView,
    description: 'Profile version recorded for the mode',
  })
  @ApiResponse({
    status: 409,
    description: 'Stale expected_version or reused intent_id; nothing recorded',
  })
  record(
    @Body() dto: RecordModeCustodyProfileDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.custody.recordProfile(universityAuthorizationContext(req), dto);
  }
}
