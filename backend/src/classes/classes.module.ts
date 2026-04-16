import { Module } from '@nestjs/common';
import { ClassesService } from './classes.service';
import { ClassesGradeLevelsService } from './classes-grade-levels.service';
import { ClassesController } from './classes.controller';
import { ClassesGradeLevelsController } from './classes-grade-levels.controller';

@Module({
  providers: [ClassesService, ClassesGradeLevelsService],
  controllers: [ClassesController, ClassesGradeLevelsController],
  exports: [ClassesService],
})
export class ClassesModule {}
