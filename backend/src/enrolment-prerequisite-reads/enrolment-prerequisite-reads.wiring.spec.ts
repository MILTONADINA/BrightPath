/**
 * FR-021 wiring: the application module reaches the two prerequisite reads
 * through their wiring module. Pure reflection; the sibling HTTP spec boots the
 * module itself.
 */
import { loadAppModule } from '../common/testing/app-module-routes.spec-helper';
import { EnrolmentPrerequisiteReadsWiringModule } from '../wiring/enrolment-prerequisite-reads.wiring.module';
import { EnrolmentPrerequisiteReadsModule } from './enrolment-prerequisite-reads.module';

const importsOf = (module: object): unknown[] =>
  (Reflect.getMetadata('imports', module) as unknown[] | undefined) ?? [];

describe('enrolment prerequisite reads wiring', () => {
  it('the wiring module imports the reads module', () => {
    expect(importsOf(EnrolmentPrerequisiteReadsWiringModule)).toEqual([
      EnrolmentPrerequisiteReadsModule,
    ]);
  });

  it('the application module mounts the wiring module', () => {
    expect(importsOf(loadAppModule())).toContain(
      EnrolmentPrerequisiteReadsWiringModule,
    );
  });
});
