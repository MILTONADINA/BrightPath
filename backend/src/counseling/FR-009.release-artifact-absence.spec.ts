import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { readModuleGraph } from '../release-artifact/release-artifact-graph';
import { DisciplinaryCounselingController } from '../disciplinary/disciplinary-counseling.controller';
import { DisciplinaryModule } from '../disciplinary/disciplinary.module';
import { StudentsProfileController } from '../students/students-profile.controller';
import { StudentsModule } from '../students/students.module';
import { CounselingAuthorityModule } from './counseling-authority.module';
import {
  CounselingProfileGuard,
  ENABLED_COUNSELING_OPERATIONS,
} from './counseling-profile.guard';
import { CounselingModule } from './counseling.module';

/**
 * Feature 10 FR-009 (BP-RELEASE-AC-001, LB-06-F15): until an accepted release
 * profile enables a counseling operation, its routes, navigation, SDK
 * operations and jobs MUST be absent from the production artifact, and the
 * guard MUST still deny a compiled-but-not-enabled operation.
 *
 * The second half holds (FR-009.release-profile-denial.spec.ts for the module,
 * FR-007.legacy-doors.spec.ts for the six legacy doors). The first half does
 * not: the release artifact is measured from the compiled AppModule graph
 * (release-artifact-graph.ts, INV-AUTHZ-047), and that graph registers the
 * counseling controllers. The release gate would therefore REFUSE a
 * FIRST_SCHOOL_PORTAL_V1 artifact (extra routes) rather than produce one
 * without them; no release-profile build that omits them exists.
 */
const NOT_PROVEN =
  'NOT_PROVEN (feature 10: AppModule imports CounselingModule unconditionally and the six legacy counseling doors live in the disciplinary and students controllers, so counseling routes and OpenAPI paths are in the built production artifact; portal navigation and SDK operations ship too; no release-profile build that omits them exists)';

type Ctor = { name: string; prototype: object };

describe('feature 10 FR-009: counseling absence from the production artifact', () => {
  it(`BP-RELEASE-AC-001 FR-009 ${NOT_PROVEN}: every compiled counseling door is denied by the profile guard, and only CounselingModule and the two legacy controllers carry counseling routes into the graph`, () => {
    // What IS true: the active profile enables nothing, and every compiled
    // counseling handler outside the module runs CounselingProfileGuard.
    expect(ENABLED_COUNSELING_OPERATIONS.size).toBe(0);
    const legacy: Array<[Ctor, string[]]> = [
      [
        DisciplinaryCounselingController,
        [
          'createCounselingSession',
          'findCounselingSessions',
          'updateCounselingSession',
          'getStudentBehaviorSummary',
        ],
      ],
      [
        StudentsProfileController,
        ['getCounselingSessions', 'createCounselingSession'],
      ],
    ];
    for (const [controller, handlers] of legacy) {
      const proto = controller.prototype;
      for (const name of handlers) {
        const handler = Reflect.get(proto, name) as object;
        expect({
          handler: `${controller.name}.${name}`,
          guards: Reflect.getMetadata(GUARDS_METADATA, handler) as unknown[],
        }).toEqual({
          handler: `${controller.name}.${name}`,
          guards: expect.arrayContaining([CounselingProfileGuard]),
        });
      }
    }

    // The authority module the legacy doors import registers no controller,
    // so it adds no counseling route to the graph.
    expect(readModuleGraph(CounselingAuthorityModule).controllers).toEqual([]);
    const disciplinary = readModuleGraph(DisciplinaryModule).controllers;
    const students = readModuleGraph(StudentsModule).controllers;
    const counseling = readModuleGraph(CounselingModule).controllers;
    for (const c of counseling) {
      expect(disciplinary).not.toContain(c);
      expect(students).not.toContain(c);
    }

    // What is NOT yet true (the reason this title is NOT_PROVEN): the
    // production graph still carries counseling routes.
    expect(disciplinary).toContain(DisciplinaryCounselingController);
    expect(students).toContain(StudentsProfileController);
    expect(counseling.length).toBeGreaterThanOrEqual(14);
  });
});
