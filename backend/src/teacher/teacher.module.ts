import { Module } from '@nestjs/common';
import { TeacherController } from './teacher.controller';
import { TeacherService } from './teacher.service';
import { TeacherClassesService } from './teacher-classes.service';
import { TeacherAssessmentsService } from './teacher-assessments.service';
import { TeacherGradesService } from './teacher-grades.service';
import { TeacherStudentsService } from './teacher-students.service';
import { TeacherParentsService } from './teacher-parents.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [TeacherController],
  providers: [
    TeacherService,
    TeacherClassesService,
    TeacherAssessmentsService,
    TeacherGradesService,
    TeacherStudentsService,
    TeacherParentsService,
  ],
})
export class TeacherModule {}
