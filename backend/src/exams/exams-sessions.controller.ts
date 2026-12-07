import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { ExamsService } from './exams.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateExamSessionDto,
  UpdateExamSessionDto,
  ExamSessionsQueryDto,
} from './dto/exams.dto';
import { EXAM_SESSION_WRITE_ROLES } from './exam-session-policy.roles';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { requestRoleScope } from '../common/request-identity';

@ApiTags('Exams')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('exams')
@UseGuards(SupabaseGuard, RolesGuard)
export class ExamsSessionsController {
  constructor(private readonly examsService: ExamsService) {}

  // ============ SESSIONS ============

  @Post('sessions')
  @Roles(...EXAM_SESSION_WRITE_ROLES)
  @ApiOperation({ summary: 'Create an exam session' })
  @ApiResponse({ status: 201, description: 'Exam session created' })
  createSession(
    @Body() dto: CreateExamSessionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Tenant ID is required');
    // organization_id is stamped server-side from the tenant in the service.
    return this.examsService.createSession(
      dto,
      tenantId,
      requireActorId(req.user?.sub),
    );
  }

  @Get('sessions')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'List exam sessions' })
  @ApiResponse({ status: 200, description: 'Exam session list' })
  findAllSessions(
    @Req() req: RoleScopedRequest,
    @Query() query: ExamSessionsQueryDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.examsService.findAllSessions(
      tenantId,
      requestRoleScope(req),
      query.academic_year_id,
    );
  }

  @Get('sessions/:id')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
  )
  @ApiOperation({ summary: 'Get exam session by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findOneSession(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.examsService.findOneSession(
      id,
      requireTenantId(req.user?.tenant_id),
      requestRoleScope(req),
    );
  }

  @Patch('sessions/:id')
  @Roles(UserRole.ADMIN, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Update an exam session' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateSession(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateExamSessionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.examsService.updateSession(
      id,
      requireTenantId(req.user?.tenant_id),
      requestRoleScope(req),
      dto,
    ); // DTO→Prisma type bridge
  }

  @Get('sessions/:id/statistics')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.EXAM_OFFICER,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get statistics for an exam session' })
  @ApiParam({ name: 'id', format: 'uuid' })
  getStatistics(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.examsService.getStatistics(
      id,
      requireTenantId(req.user?.tenant_id),
      requestRoleScope(req),
    );
  }
}
