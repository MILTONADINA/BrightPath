/**
 * Wiring wave m: conduct purpose grants (J141) and safety and retention
 * assignments (J142). The routes and services are registered by
 * DisciplinaryModule; ApproverGrantsModule supplies the school-named approver
 * they require. Importing this module admits, enables and activates nothing:
 * every route of the wave stays refused in a release runtime.
 */
import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { DisciplinaryModule } from '../disciplinary/disciplinary.module';

@Module({
  imports: [DisciplinaryModule, ApproverGrantsModule],
})
export class WaveMWiringModule {}
