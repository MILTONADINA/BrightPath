import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { GradesService } from './grades.service';
import { CreateGradeDto } from './dto/create-grade.dto';
import { UpdateGradeDto } from './dto/update-grade.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesController {
  constructor(private readonly gradesService: GradesService) {}

  @Post()
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  create(@Body() createDto: CreateGradeDto, @Req() req: Request) {
    const userId = req.user!.sub;
    return this.gradesService.create(createDto, userId);
  }

  @Post('bulk')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  createBulk(@Body() createDtos: CreateGradeDto[], @Req() req: Request) {
    const userId = req.user!.sub;
    return this.gradesService.createBulk(createDtos, userId);
  }

  @Get()
  findAll(
    @Query('tenantId') tenantId: string,
    @Query('studentId') studentId: string,
    @Query('subjectId') subjectId: string,
    @Query('classId') classId: string,
    @Query('termId') termId: string,
    @Req() _req: Request,
  ) {
    return this.gradesService.findAll(tenantId, {
      studentId,
      subjectId,
      classId,
      termId,
    });
  }

  @Get('student/:studentId')
  findByStudent(
    @Param('studentId') studentId: string,
    @Query('tenantId') tenantId: string,
    @Query('termId') termId: string,
    @Req() _req: Request,
  ) {
    return this.gradesService.findByStudent(studentId, tenantId, termId);
  }

  @Get('average/:studentId/:subjectId/:termId')
  calculateAverage(
    @Param('studentId') studentId: string,
    @Param('subjectId') subjectId: string,
    @Param('termId') termId: string,
    @Query('tenantId') tenantId: string,
    @Req() _req: Request,
  ) {
    return this.gradesService.calculateStudentAverage(
      studentId,
      subjectId,
      termId,
      tenantId,
    );
  }

  @Patch(':id')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  update(
    @Param('id') id: string,
    @Body() updateDto: UpdateGradeDto,
    @Query('tenantId') tenantId: string,
    @Req() _req: Request,
  ) {
    return this.gradesService.update(id, tenantId, updateDto);
  }

  @Post(':id/publish')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  publish(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
    @Req() req: Request,
  ) {
    const userId = req.user!.sub;
    return this.gradesService.publish(id, tenantId, userId);
  }

  @Post('publish-bulk')
  publishBulk(
    @Body() ids: string[],
    @Query('tenantId') tenantId: string,
    @Req() req: Request,
  ) {
    const userId = req.user!.sub;
    return this.gradesService.publishBulk(ids, tenantId, userId);
  }

  @Delete(':id')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  remove(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
    @Req() _req: Request,
  ) {
    return this.gradesService.remove(id, tenantId);
  }
}
