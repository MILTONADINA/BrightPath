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
import { UniversityExamSlipsService } from './university-exam-slips.service';
import { UniversityExamArrangementsService } from './university-exam-arrangements.service';
import {
  IssueExamSlipDto,
  RequestExamArrangementDto,
} from './dto/university-exam-slip.dto';
import { RequiresExamCapability } from './university-exam-capability.guard';
import {
  UniversityExamArrangementRequestView,
  UniversityExamSlipView,
} from './dto/university-exam-registration-response.dto';

/** FR-013 admission slips and special-arrangement requests (staff-recorded). */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams/registrations')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamSlipsController {
  constructor(
    private readonly slips: UniversityExamSlipsService,
    private readonly arrangements: UniversityExamArrangementsService,
  ) {}

  @Post(':id/slips')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_REGISTRATION_DECIDE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Issue an admission slip for an approved registration',
    description:
      'Payment is not checked; a slip never proves settlement (FR-013).',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamSlipView,
    description: 'Slip issued',
  })
  @ApiResponse({ status: 404, description: 'Registration not found' })
  @ApiResponse({
    status: 409,
    description: 'Registration not approved or intent reused',
  })
  issueSlip(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: IssueExamSlipDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.slips.issueSlip(universityAuthorizationContext(req), id, dto);
  }

  @Post(':id/arrangements')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_REGISTRATION_DECIDE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Record a special-arrangements request',
    description:
      'Recording a request does not approve an arrangement or change the registration (FR-013).',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamArrangementRequestView,
    description: 'Request recorded',
  })
  @ApiResponse({ status: 404, description: 'Registration not found' })
  @ApiResponse({ status: 409, description: 'Intent reused' })
  requestArrangement(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RequestExamArrangementDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.arrangements.requestArrangement(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }
}
