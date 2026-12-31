import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
  ParseUUIDPipe,
  Query,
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
import { Prisma } from '@prisma/client';
import { GradeLevelsService } from './academic/grade-levels.service';
import { requireActorId } from './common/require-actor-id';
import { requireTenantId } from './common/require-tenant-id';
import { SupabaseGuard } from './auth/supabase.guard';
import { RolesGuard } from './auth/roles.guard';
import { Roles, UserRole } from './auth/roles.decorator';
import {
  AcademicCreateGradeLevelDto,
  AcademicUpdateGradeLevelDto,
} from './academic/dto/academic.dto';
import { PaginationQueryDto } from './common/dto/pagination.dto';

import {
  AdmitsCohortHolder,
  heldSchools,
} from './common/school-holder-list-door';

@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicGradeLevelsController {
  constructor(private readonly gradeLevelsService: GradeLevelsService) {}

  @Post('grade-levels')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new grade level' })
  @ApiResponse({ status: 201, description: 'Grade level created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  createGradeLevel(
    @Request() req: Express.Request,
    @Body() data: AcademicCreateGradeLevelDto,
  ) {
    return this.gradeLevelsService.create(
      requireActorId(req.user?.sub),
      data as unknown as Prisma.grade_levelsUncheckedCreateInput,
    );
  }

  @Get('grade-levels')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @AdmitsCohortHolder()
  @ApiOperation({ summary: 'List all grade levels for the current tenant' })
  @ApiResponse({ status: 200, description: 'List of grade levels' })
  findAllGradeLevels(
    @Request() req: Express.Request,
    @Query() query: PaginationQueryDto,
  ) {
    const userId = requireActorId(req.user?.sub);
    const held = heldSchools(req);
    if (held) return this.gradeLevelsService.findAll(userId, query, held);
    return this.gradeLevelsService.findAll(userId, query);
  }

  @Get('grade-levels/:id')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'Get a single grade level by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Grade level details' })
  @ApiResponse({ status: 404, description: 'Grade level not found' })
  findOneGradeLevel(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: Express.Request,
  ) {
    return this.gradeLevelsService.findOne(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Patch('grade-levels/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a grade level' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Grade level updated' })
  @ApiResponse({ status: 404, description: 'Grade level not found' })
  updateGradeLevel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: AcademicUpdateGradeLevelDto,
    @Request() req: Express.Request,
  ) {
    return this.gradeLevelsService.update(
      id,
      requireTenantId(req.user?.tenant_id),
      data,
      requireActorId(req.user?.sub),
    );
  }

  @Delete('grade-levels/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a grade level' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Grade level deleted' })
  removeGradeLevel(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: Express.Request,
  ) {
    return this.gradeLevelsService.remove(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }
}
