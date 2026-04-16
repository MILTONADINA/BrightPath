import { Module } from '@nestjs/common';
import { ClassesService } from './classes.service';
import { ClassesGradeLevelsService } from './classes-grade-levels.service';
import { ClassesController } from './classes.controller';

@Module({
  providers: [ClassesService, ClassesGradeLevelsService],
  controllers: [ClassesController],
  exports: [ClassesService],
})
export class ClassesModule {}
