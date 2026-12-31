import { ClassFormClassesService } from './class-form-classes.service';
import { Module } from '@nestjs/common';
import { ClassesService } from './classes.service';
import { ClassesGradeLevelsService } from './classes-grade-levels.service';
import { ClassesController } from './classes.controller';
import { ClassesGradeLevelsController } from './classes-grade-levels.controller';
import { ClassesSubjectsController } from './classes-subjects.controller';
import { ClassFormChoicesController } from './class-form-choices.controller';

@Module({
  providers: [
    ClassesService,
    ClassesGradeLevelsService,
    ClassFormClassesService,
  ],
  // ORDER MATTERS: NestJS registers routes in controller-array order and
  // Express matches first-registered-first. ClassesGradeLevelsController owns
  // the LITERAL routes GET /classes/grade-levels and /classes/sections — it
  // MUST come before ClassesController, whose @Get(':id') (ParseUUIDPipe) would
  // otherwise capture "sections"/"grade-levels" as an id and 400 (audit R3).
  controllers: [
    ClassFormChoicesController,
    ClassesGradeLevelsController,
    ClassesController,
    ClassesSubjectsController,
  ],
  exports: [ClassesService],
})
export class ClassesModule {}
