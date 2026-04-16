import { Module } from '@nestjs/common';
import { TeacherController } from './teacher.controller';
import { TeacherService } from './teacher.service';
import { TeacherClassesService } from './teacher-classes.service';
import { TeacherAssessmentsService } from './teacher-assessments.service';
import { TeacherParentsService } from './teacher-parents.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [TeacherController],
  providers: [
    TeacherService,
    TeacherClassesService,
    TeacherAssessmentsService,
    TeacherParentsService,
  ],
})
export class TeacherModule {}
