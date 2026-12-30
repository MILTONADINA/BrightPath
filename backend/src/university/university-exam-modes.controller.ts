import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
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
import { UniversityExamModesService } from './university-exam-modes.service';
import { SetExamModeDto } from './dto/university-exam-mode.dto';
import { RequiresExamCapability } from './university-exam-capability.guard';
import { UniversityExamModeActivationView } from './dto/university-exam-integrity-response.dto';

/** FR-001 examination mode activation (written, practical, oral, competency, external). */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams/modes')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamModesController {
  constructor(private readonly modes: UniversityExamModesService) {}

  @Get()
  @Roles(...EXAM_ADMIN_ROLES)
  @ApiOperation({
    summary: 'List examination mode activation history (max 100)',
  })
  @ApiResponse({
    status: 200,
    type: [UniversityExamModeActivationView],
    description: 'Activations returned',
  })
  listModes(@Req() req: RoleScopedRequest) {
    return this.modes.listModes(universityAuthorizationContext(req));
  }

  @Post()
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_CONFIG_ADMINISTER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Approve or withdraw one examination mode' })
  @ApiResponse({
    status: 201,
    type: UniversityExamModeActivationView,
    description: 'Mode decision recorded',
  })
  @ApiResponse({
    status: 409,
    description: 'Decision conflicts with mode state',
  })
  setMode(@Body() dto: SetExamModeDto, @Req() req: RoleScopedRequest) {
    return this.modes.setMode(universityAuthorizationContext(req), dto);
  }
}
