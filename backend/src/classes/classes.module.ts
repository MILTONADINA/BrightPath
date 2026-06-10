import { Module } from '@nestjs/common';
import { ClassesService } from './classes.service';
import { ClassesGradeLevelsService } from './classes-grade-levels.service';
import { ClassesController } from './classes.controller';
import { ClassesGradeLevelsController } from './classes-grade-levels.controller';
import { ClassesSubjectsController } from './classes-subjects.controller';

@Module({
  providers: [ClassesService, ClassesGradeLevelsService],
  controllers: [
    ClassesController,
    ClassesGradeLevelsController,
    ClassesSubjectsController,
  ],
  exports: [ClassesService],
})
export class ClassesModule {}
