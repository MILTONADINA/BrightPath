/**
 * Wiring wave o (J004, P1#58): the school publication policy is drafted by one
 * holder of BP-ASSESSMENT-POLICY-001 and signed by another (feature 01,
 * PPS-1..PPS-6), and the grade lifecycle reads the signed version. The second
 * signer holds the same school capability, so no approver port is bound.
 *
 * Importing a module admits nothing: a release-restricted runtime still refuses
 * every operation that no activated manifest admits.
 */
import { Module } from '@nestjs/common';
import { AcademicPublicationModule } from '../academic-publication/academic-publication.module';

@Module({ imports: [AcademicPublicationModule] })
export class WaveOWiringModule {}
