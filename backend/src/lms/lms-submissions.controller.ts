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
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { LmsSubmissionsService } from './lms-submissions.service';
import { SubmitAssignmentDto } from './dto/submit-assignment.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requireActorId } from '../common/require-actor-id';
import { ApiUuidParams } from '../common/api-uuid-params.decorator';

/**
 * LmsSubmissionsController — the student "submit my work" endpoint for an LMS
 * assignment. Student + tenant are resolved from the JWT, never the client.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsSubmissionsController {
  constructor(private readonly service: LmsSubmissionsService) {}

  @Post('assignments/:id/submit')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: "Submit the caller's own work for an assignment" })
  @ApiResponse({ status: 201, description: 'Submission saved' })
  @ApiResponse({ status: 404, description: 'Assignment or student not found' })
  @ApiUuidParams(['id'])
  submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitAssignmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.submit(requireActorId(req.user?.sub), id, dto);
  }
}
