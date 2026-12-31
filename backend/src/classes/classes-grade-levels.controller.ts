import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { ClassesService } from './classes.service';

import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { requestRoleScope } from '../common/request-identity';
import { grantedGrade } from '../academic/grade-level-granted-school.helper';
import { Roles } from '../auth/roles.decorator';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import {
  CreateGradeLevelDto,
  UpdateGradeLevelDto,
} from './dto/update-class.dto';
import {
  CLASSES_READ_ROLES,
  CLASSES_WRITE_ROLES,
} from './classes-policy.roles';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Classes')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('classes')
@UseGuards(SupabaseGuard, RolesGuard)
export class ClassesGradeLevelsController {
  constructor(private readonly classesService: ClassesService) {}

  @Get('grade-levels')
  @Roles(...CLASSES_READ_ROLES)
  @AdmitsSchoolGrant('BP-ACADEMIC-LEVEL-001')
  @ApiOperation({ summary: 'List all grade levels' })
  @ApiResponse({
    status: 200,
    description: 'Grade levels returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findAllGradeLevels(@Req() req: RoleScopedRequest) {
    return this.classesService.findAllGradeLevels(
      requireActorId(req.user?.sub),
      grantedGrade.list(req)?.organizationIds,
    );
  }

  // Static segment: lives here (alongside grade-levels) so it resolves ahead
  // of ClassesController's @Get(':id') param route — backs the attendance,
  // QuickActions and GradePublishing class-section dropdowns.
  @Get('sections')
  @Roles(...CLASSES_READ_ROLES)
  @ApiOperation({ summary: 'List the tenant class sections for dropdowns' })
  @ApiResponse({ status: 200, description: 'Class sections returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findAllSections(@Req() req: Request, @Query() query: PaginationQueryDto) {
    return this.classesService.findAllSections(
      requireActorId(req.user?.sub),
      query,
    );
  }

  @Post('grade-levels')
  @AdmitsSchoolGrant('BP-ACADEMIC-LEVEL-001')
  @ApiOperation({ summary: 'Create a new grade level' })
  @ApiResponse({ status: 201, description: 'Grade level created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  createGradeLevel(
    @Req() req: RoleScopedRequest,
    @Body() data: CreateGradeLevelDto,
  ) {
    requireActorId(req.user?.sub);
    return this.classesService.createGradeLevel(
      requireTenantId(req.tenantId),
      requestRoleScope(req).organizationIds,
      data as unknown as Prisma.grade_levelsUncheckedCreateInput,
    ); // DTO→Prisma type bridge
  }

  @Patch('grade-levels/:id')
  @Roles(...CLASSES_WRITE_ROLES)
  @ApiOperation({ summary: 'Update a grade level' })
  @ApiResponse({ status: 200, description: 'Grade level updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Grade level not found' })
  updateGradeLevel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateGradeLevelDto,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.classesService.updateGradeLevel(
      id,
      requireTenantId(req.user?.tenant_id),
      data,
      requireActorId(req.user?.sub),
    ); // DTO→Prisma type bridge
  }

  @Delete('grade-levels/:id')
  @Roles(...CLASSES_WRITE_ROLES)
  @ApiOperation({ summary: 'Delete a grade level' })
  @ApiResponse({ status: 200, description: 'Grade level deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Grade level not found' })
  removeGradeLevel(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.classesService.removeGradeLevel(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }
}
