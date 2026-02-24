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
} from '@nestjs/common';
import { Request } from 'express';
import { ClassesService } from './classes.service';
import { Prisma } from '@prisma/client';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateClassDto } from './dto/create-class.dto';

@Controller('classes')
@UseGuards(SupabaseGuard, RolesGuard)
export class ClassesController {
  constructor(private readonly classesService: ClassesService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  create(
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
    @Body() data: CreateClassDto,
  ) {
    return this.classesService.create({
      ...data,
      tenant_id: req.user?.tenant_id,
    });
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  findAll(
    @Req() req: Request,
    @Query('academic_year_id') academicYearId?: string,
    @Query('class_teacher_id') teacherId?: string,
  ) {
    return this.classesService.findAll(req.user.sub, {
      academicYearId,
      teacherId,
    });
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  findOne(@Param('id') id: string) {
    return this.classesService.findOne(id);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  update(
    @Param('id') id: string,
    @Body() data: Prisma.classesUncheckedUpdateInput,
  ) {
    return this.classesService.update(id, data);
  }

  @Get(':id/student-count')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  getStudentCount(@Param('id') id: string) {
    return this.classesService.getStudentCount(id);
  }

  @Get(':id/timetable')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  getTimetable(@Param('id') id: string) {
    return this.classesService.getTimetable(id);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.classesService.remove(id);
  }
  @Get('grade-levels')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  findAllGradeLevels(@Req() req: Request) {
    return this.classesService.findAllGradeLevels(req.user.sub);
  }

  @Post('grade-levels')
  @Roles(UserRole.ADMIN)
  createGradeLevel(
    @Req() req: Request,
    @Body() data: Prisma.grade_levelsUncheckedCreateInput,
  ) {
    return this.classesService.createGradeLevel(req.user.sub, data);
  }

  @Patch('grade-levels/:id')
  @Roles(UserRole.ADMIN)
  updateGradeLevel(
    @Param('id') id: string,
    @Body() data: Prisma.grade_levelsUncheckedUpdateInput,
  ) {
    return this.classesService.updateGradeLevel(id, data);
  }

  @Delete('grade-levels/:id')
  @Roles(UserRole.ADMIN)
  removeGradeLevel(@Param('id') id: string) {
    return this.classesService.removeGradeLevel(id);
  }
}
