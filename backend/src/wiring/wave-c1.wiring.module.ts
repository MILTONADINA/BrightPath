import { Module } from '@nestjs/common';
import { AlumniModule } from '../alumni/alumni.module';
import { AlumniOutcomesModule } from '../alumni-outcomes/alumni-outcomes.module';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { TvetModule } from '../tvet/tvet.module';

/**
 * Every module of wave c1. AlumniOutcomesModule comes before AlumniModule so
 * that `/alumni/journeys` and `/alumni/chapters` are not shadowed by
 * `/alumni/:id`. Importing a module enables no operation: the release catalogue
 * admits none of this wave's routes.
 */
@Module({
  imports: [
    ApproverGrantsModule,
    AlumniOutcomesModule,
    AlumniModule,
    TvetModule,
  ],
})
export class WaveC1WiringModule {}
