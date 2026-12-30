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
import { UniversityExamConflictsService } from './university-exam-conflicts.service';
import { DeclareExamConflictDto } from './dto/university-exam-conflict.dto';
import { RequiresExamCapability } from './university-exam-capability.guard';
import { UniversityExamConflictDeclarationView } from './dto/university-exam-registration-response.dto';

/** FR-017 append-only reviewer conflict declarations. */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams/registrations')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamConflictsController {
  constructor(private readonly conflicts: UniversityExamConflictsService) {}

  @Post(':id/conflict-declarations')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_RESULT_MODERATE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Record a reviewer conflict against one registration (append-only)',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamConflictDeclarationView,
    description: 'Declaration recorded or replayed',
  })
  @ApiResponse({ status: 409, description: 'Intent reused with other content' })
  declareConflict(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DeclareExamConflictDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.conflicts.declareConflict(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }
}
