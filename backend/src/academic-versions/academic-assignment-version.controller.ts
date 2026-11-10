import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AcademicAssignmentVersionService } from './academic-assignment-version.service';
import {
  AssignmentVersionBodyDto,
  ListAssignmentHistoryQueryDto,
} from './dto/assignment-version.dto';
import { ACADEMIC_VERSION_WRITE_ROLES } from './academic-version-intent.helper';

/** Staff assignment versions: create, supersede, history (BP-ACADEMIC-ASSIGNMENT-001). */
@ApiTags('Academic Versions')
@ApiBearerAuth('supabase-jwt')
@Controller('academic-versions/assignments')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicAssignmentVersionController {
  constructor(private readonly service: AcademicAssignmentVersionService) {}

  @Post()
  @Roles(...ACADEMIC_VERSION_WRITE_ROLES)
  @ApiOperation({ summary: 'Assign a staff member to a subject and cohort' })
  @ApiCreatedResponse({ description: 'Published assignment version' })
  @ApiConflictResponse({
    description: 'Overlap, superseded cohort version, or intent conflict',
  })
  @ApiNotFoundResponse({
    description: 'Staff or cohort not found in this school',
  })
  create(
    @Body() dto: AssignmentVersionBodyDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.create(req.user.sub, dto);
  }

  @Post(':assignment_key/versions')
  @Roles(...ACADEMIC_VERSION_WRITE_ROLES)
  @ApiOperation({
    summary:
      'Publish a new version of an assignment, superseding the current one',
  })
  @ApiOkResponse({ description: 'New published assignment version' })
  @ApiNotFoundResponse({ description: 'No current assignment version' })
  @ApiConflictResponse({
    description: 'Concurrent supersession, overlap, or intent conflict',
  })
  supersede(
    @Param('assignment_key', ParseUUIDPipe) assignmentKey: string,
    @Body() dto: AssignmentVersionBodyDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.supersede(req.user.sub, assignmentKey, dto);
  }

  @Get(':assignment_key/history')
  @Roles(...ACADEMIC_VERSION_WRITE_ROLES)
  @ApiOperation({
    summary: 'List every version of one assignment (max 100 per page)',
  })
  @ApiOkResponse({ description: 'Paginated assignment version history' })
  history(
    @Param('assignment_key', ParseUUIDPipe) assignmentKey: string,
    @Query() query: ListAssignmentHistoryQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.history(req.user.sub, assignmentKey, query);
  }
}
