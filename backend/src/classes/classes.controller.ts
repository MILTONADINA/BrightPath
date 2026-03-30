import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { ClassesService } from './classes.service';

import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateClassDto } from './dto/create-class.dto';
import { UpdateClassDto, CreateGradeLevelDto, UpdateGradeLevelDto } from './dto/update-class.dto';

@ApiTags('Classes')
@ApiBearerAuth('supabase-jwt')
@Controller('classes')
@UseGuards(SupabaseGuard, RolesGuard)
export class ClassesController {
  constructor(private readonly classesService: ClassesService) {}

  @ApiOperation({ summary: 'Create class' })
  @ApiResponse({ status: 201, description: 'Create class' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new class' })
  @ApiResponse({ status: 201, description: 'Class created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  create(
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
    @Body() data: CreateClassDto,
  ) {
    return this.classesService.create({
      ...data,
      tenant_id: req.user!.tenant_id ?? '',
    });
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'List all classes with optional filters' })
  @ApiResponse({ status: 200, description: 'Classes returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  findAll(
    @Req() req: Request,
    @Query('academic_year_id') academicYearId?: string,
    @Query('class_teacher_id') teacherId?: string,
  ) {
    return this.classesService.findAll(req.user!.sub, {
      academicYearId,
      teacherId,
    });
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get a single class by ID' })
  @ApiResponse({ status: 200, description: 'Class returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Class not found' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.classesService.findOne(id, req.user?.tenant_id ?? '');
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a class' })
  @ApiResponse({ status: 200, description: 'Class updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Class not found' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateClassDto,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.classesService.update(id, req.user?.tenant_id ?? '', data as unknown as Prisma.classesUncheckedUpdateInput); // DTO→Prisma type bridge
  }

  @Get(':id/student-count')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get student count for a class' })
  @ApiResponse({ status: 200, description: 'Student count returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Class not found' })
  getStudentCount(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.classesService.getStudentCount(id, req.user?.tenant_id ?? '');
  }

  @Get(':id/timetable')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get timetable for a class' })
  @ApiResponse({ status: 200, description: 'Timetable returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Class not found' })
  getTimetable(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.classesService.getTimetable(id, req.user?.tenant_id ?? '');
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a class' })
  @ApiResponse({ status: 200, description: 'Class deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Class not found' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.classesService.remove(id, req.user?.tenant_id ?? '');
  }

  @Get('grade-levels')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'List all grade levels' })
  @ApiResponse({ status: 200, description: 'Grade levels returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findAllGradeLevels(@Req() req: Request) {
    return this.classesService.findAllGradeLevels(req.user!.sub);
  }

  @Post('grade-levels')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new grade level' })
  @ApiResponse({ status: 201, description: 'Grade level created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  createGradeLevel(
    @Req() req: Request,
    @Body() data: CreateGradeLevelDto,
  ) {
    return this.classesService.createGradeLevel(req.user!.sub, data as unknown as Prisma.grade_levelsUncheckedCreateInput); // DTO→Prisma type bridge
  }

  @Patch('grade-levels/:id')
  @Roles(UserRole.ADMIN)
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
    return this.classesService.updateGradeLevel(id, req.user?.tenant_id ?? '', data as unknown as Prisma.grade_levelsUncheckedUpdateInput); // DTO→Prisma type bridge
  }

  @Delete('grade-levels/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a grade level' })
  @ApiResponse({ status: 200, description: 'Grade level deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Grade level not found' })
  removeGradeLevel(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.classesService.removeGradeLevel(id, req.user?.tenant_id ?? '');
  }
}
