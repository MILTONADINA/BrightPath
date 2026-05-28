import { Module } from '@nestjs/common';
import { StudentsService } from './students.service';
import { StudentsCoreService } from './students-core.service';
import { StudentsCreateHelpersService } from './students-create-helpers.service';
import { StudentsMutationsService } from './students-mutations.service';
import { StudentsProfileService } from './students-profile.service';
import { StudentsController } from './students.controller';
import { StudentsProfileController } from './students-profile.controller';

@Module({
  providers: [
    StudentsService,
    StudentsCoreService,
    StudentsCreateHelpersService,
    StudentsMutationsService,
    StudentsProfileService,
  ],
  controllers: [StudentsController, StudentsProfileController],
  exports: [StudentsService],
})
export class StudentsModule {}
