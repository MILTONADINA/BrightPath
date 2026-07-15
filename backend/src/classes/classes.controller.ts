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
import { ClassesService } from './classes.service';

import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateClassDto } from './dto/create-class.dto';
import { UpdateClassDto } from './dto/update-class.dto';
import { PaginationQueryDto } from '../common/dto/pagination.dto';

@ApiTags('Classes')
@ApiBearerAuth('supabase-jwt')
@Controller('classes')
@UseGuards(SupabaseGuard, RolesGuard)
export class ClassesController {
  constructor(private readonly classesService: ClassesService) {}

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
  async findAll(
    @Req() req: Request,
    @Query() pagination: PaginationQueryDto,
    @Query('academic_year_id') academicYearId?: string,
    @Query('class_teacher_id') teacherId?: string,
  ) {
    const result = await this.classesService.findAll(req.user!.sub, {
      academicYearId,
      teacherId,
      page: pagination.page ?? 1,
      limit: pagination.limit ?? 25,
    });
    // F-043: hoist to a single envelope (data = bare array, meta at envelope
    // level) so the global ResponseInterceptor's `success` pass-through avoids
    // {data:{data,meta}} double-nesting — the native Flutter attendance &
    // grade-entry class pickers use a single-level unwrap and else get [].
    return { success: true, data: result.data, meta: result.meta };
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
    return this.classesService.update(id, req.user?.tenant_id ?? '', data); // DTO→Prisma type bridge
  }

  @Get(':id/student-count')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get student count for a class' })
  @ApiResponse({
    status: 200,
    description: 'Student count returned successfully',
  })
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
}
