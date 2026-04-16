import { Module } from '@nestjs/common';
import { StudentsService } from './students.service';
import { StudentsCoreService } from './students-core.service';
import { StudentsProfileService } from './students-profile.service';
import { StudentsController } from './students.controller';

@Module({
  providers: [StudentsService, StudentsCoreService, StudentsProfileService],
  controllers: [StudentsController],
  exports: [StudentsService],
})
export class StudentsModule {}
