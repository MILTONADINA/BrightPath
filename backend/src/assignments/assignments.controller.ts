import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AssignmentsService } from './assignments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RoleScopedRequest } from '../auth/roles.guard';
import { AssignmentListQueryDto } from './dto/assignment-list-query.dto';
import { AssignmentListResponseDto } from './dto/assignment-list-response.dto';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { requireAssignmentPrincipal } from './assignment-request-principal';

@ApiTags('Assignments')
@ApiBearerAuth('supabase-jwt')
@Controller('assignments')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssignmentsController {
  constructor(private readonly assignmentsService: AssignmentsService) {}

  @Get()
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
  )
  @ApiResponse({ status: 400, description: 'Bad request - invalid input' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiOperation({ summary: 'List all assignments with optional filters' })
  @ApiResponse({
    status: 200,
    description: 'Assignments returned successfully',
    type: AssignmentListResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findAll(
    @Query() query: AssignmentListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const { tenantId, userId } = requireAssignmentPrincipal(req);
    // Forward roles so the service hides draft (unpublished) assignments from
    // non-staff callers (students/parents).
    return this.assignmentsService
      .findAll(
        tenantId,
        query.courseId,
        query.classId,
        query.termId,
        query.status,
        req.authorizedRoles ?? req.userRoles ?? [],
        userId,
        { limit: query.limit, after: query.after },
      )
      .then((page) => ({
        success: true,
        data: 'data' in page ? page.data : page,
        meta: 'meta' in page ? page.meta : undefined,
      }));
  }

  @Get('parent/:studentId/children')
  @Roles(UserRole.PARENT)
  @UseGuards(ParentChildGuard)
  @ApiResponse({ status: 400, description: 'Bad request - invalid input' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiOperation({ summary: "List one linked child's published assignments" })
  @ApiResponse({ status: 200, description: 'Child assignments returned' })
  findForChild(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: RoleScopedRequest,
  ) {
    const { tenantId } = requireAssignmentPrincipal(req);
    return this.assignmentsService.findForChild(tenantId, studentId);
  }

  @Get(':id')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
  )
  @ApiResponse({ status: 400, description: 'Bad request - invalid input' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiOperation({ summary: 'Get a single assignment by ID' })
  @ApiResponse({ status: 200, description: 'Assignment returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const { tenantId, userId } = requireAssignmentPrincipal(req);
    // Forward caller identity so the service scopes submissions: a STUDENT sees
    // only their own; privileged graders see all (object-level auth).
    return this.assignmentsService.findOne(
      id,
      tenantId,
      userId,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }
}
