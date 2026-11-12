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
  ApiParam,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { LmsReadsService } from './lms-reads.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { LMS_MATERIAL_READ_ROLES } from './lms-access-roles';

/**
 * LmsReadsController — tenant-scoped list reads: course materials and a
 * student's learning progress. Tenant/roles come from the JWT.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard, LmsCapabilityGuard)
@RequireLmsCapability('materials')
export class LmsReadsController {
  constructor(private readonly service: LmsReadsService) {}

  @Get('materials')
  @Roles(...LMS_MATERIAL_READ_ROLES)
  @ApiOperation({ summary: 'List course materials for the tenant' })
  @ApiQuery({ name: 'courseId', required: false })
  @ApiQuery({ name: 'subjectId', required: false })
  @ApiQuery({ name: 'classId', required: false })
  listMaterials(
    @Req() req: RoleScopedRequest,
    @Query('courseId') courseId?: string,
    @Query('subjectId') subjectId?: string,
    @Query('classId') classId?: string,
  ) {
    return this.service.listMaterials(
      req.user.sub,
      { courseId, subjectId, classId },
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Get('progress/student/:studentId')
  @Roles(...LMS_MATERIAL_READ_ROLES)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: "A student's learning progress across materials" })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiQuery({ name: 'courseId', required: false })
  studentProgress(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: RoleScopedRequest,
    @Query('courseId') courseId?: string,
  ) {
    return this.service.studentProgress(
      req.user.sub,
      studentId,
      courseId,
      req.authorizedRoleRows ?? [],
    );
  }
}
