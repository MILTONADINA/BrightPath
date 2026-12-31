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
import { RolesGuard, type RoleScopedRequest } from './auth/roles.guard';
import { AdmitsSchoolGrant } from './auth/role-grants/school-grant-door.helper';
import { grantedGrade } from './academic/grade-level-granted-school.helper';
import { Roles, UserRole } from './auth/roles.decorator';
import {
  AcademicCreateGradeLevelDto,
  AcademicUpdateGradeLevelDto,
} from './academic/dto/academic.dto';
import { PaginationQueryDto } from './common/dto/pagination.dto';

@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicGradeLevelsController {
  constructor(private readonly gradeLevelsService: GradeLevelsService) {}

  @Post('grade-levels')
  @AdmitsSchoolGrant('BP-ACADEMIC-LEVEL-001')
  @ApiOperation({ summary: 'Create a new grade level' })
  @ApiResponse({ status: 201, description: 'Grade level created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  createGradeLevel(
    @Request() req: RoleScopedRequest,
    @Body() data: AcademicCreateGradeLevelDto,
  ) {
    return this.gradeLevelsService.create(
      ...grantedGrade.create(req),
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
  @AdmitsSchoolGrant('BP-ACADEMIC-LEVEL-001')
  @ApiOperation({ summary: 'List all grade levels for the current tenant' })
  @ApiResponse({ status: 200, description: 'List of grade levels' })
  findAllGradeLevels(
    @Request() req: RoleScopedRequest,
    @Query() query: PaginationQueryDto,
  ) {
    return this.gradeLevelsService.findAll(
      requireActorId(req.user?.sub),
      query,
      grantedGrade.list(req),
    );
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
