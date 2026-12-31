import { Module } from '@nestjs/common';
import { EnrolmentPrerequisiteReadsModule } from '../enrolment-prerequisite-reads/enrolment-prerequisite-reads.module';

/**
 * Wiring of the two FR-021 enrolment prerequisite reads, mounted by one import
 * in app.module. Mounting admits nothing: both operations stay refused in a
 * release runtime.
 */
@Module({ imports: [EnrolmentPrerequisiteReadsModule] })
export class EnrolmentPrerequisiteReadsWiringModule {}
