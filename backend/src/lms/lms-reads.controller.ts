import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiQuery,
  ApiBearerAuth,
  ApiOkResponse,
  ApiResponse,
} from '@nestjs/swagger';
import { LmsReadsService } from './lms-reads.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { LMS_MATERIAL_READ_ROLES } from './lms-access-roles';
import { MaterialListQueryDto } from './dto/material-page-query.dto';
import { CourseMaterialResponseDto } from './dto/course-material-response.dto';
import { toMaterialPage } from './material-page.helper';
import { requireActorId } from '../common/require-actor-id';
import { ApiUuidParams } from '../common/api-uuid-params.decorator';

/**
 * LmsReadsController — tenant-scoped list reads: course materials and a
 * student's learning progress. Tenant/roles come from the JWT.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsReadsController {
  constructor(private readonly service: LmsReadsService) {}

  @Get('materials')
  @Roles(...LMS_MATERIAL_READ_ROLES)
  @ApiOperation({ summary: 'List course materials for the tenant' })
  @ApiOkResponse({ type: [CourseMaterialResponseDto] })
  @ApiResponse({ status: 400, description: 'Invalid filter id or paging' })
  listMaterials(
    @Req() req: RoleScopedRequest,
    @Query() query: MaterialListQueryDto,
  ) {
    return this.service.listMaterials(
      requireActorId(req.user?.sub),
      {
        courseId: query.courseId,
        subjectId: query.subjectId,
        classId: query.classId,
      },
      req.authorizedRoles ?? req.userRoles ?? [],
      toMaterialPage(query),
    );
  }

  @Get('progress/student/:studentId')
  @Roles(...LMS_MATERIAL_READ_ROLES)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: "A student's learning progress across materials" })
  @ApiQuery({ name: 'courseId', required: false })
  @ApiUuidParams(['studentId'], {
    status: 200,
    description: 'Learning progress',
  })
  studentProgress(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: RoleScopedRequest,
    @Query('courseId') courseId?: string,
  ) {
    return this.service.studentProgress(
      requireActorId(req.user?.sub),
      studentId,
      courseId,
      req.authorizedRoleRows ?? [],
    );
  }
}
