import 'reflect-metadata';
import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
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
 * Feature 10 FR-009 (LB-06-F15): until an accepted release
 * profile enables a counseling operation, its routes, navigation, SDK
 * operations and jobs MUST be absent from the production artifact, and the
 * guard MUST still deny a compiled-but-not-enabled operation.
 *
 * What holds: the guard half (FR-009.release-profile-denial.spec.ts for the
 * module, FR-007.legacy-doors.spec.ts for the six legacy doors), and the
 * backend half of absence: in a release-restricted runtime CounselingModule
 * and the `/disciplinary/counseling` door register no controller and the two
 * `/students/counseling/sessions` handlers carry no route
 * (`common/department-family-release.helper.ts`, feature 13 FR-003).
 *
 * Why the row stays NOT_PROVEN: its spec line carries no requirement id and
 * two approved requirements fit it (BP-BLUEPRINT-0160-001 and
 * BP-BLUEPRINT-0171-001), so no title can credit it; and the portal release
 * bundle still ships the counseling SDK calls
 * (`apps/portal/src/lib/api/counseling.ts`) and mounts the `/counselor` and
 * `/portal/counseling` route tables, so "SDK operations ... absent from the
 * production artifact" is not met for the portal.
 */
const NOT_PROVEN =
  'NOT_PROVEN (spec gap: the FR-009 line carries no requirement id and both BP-BLUEPRINT-0160-001 and BP-BLUEPRINT-0171-001 fit it; the portal release bundle still ships the counseling SDK calls of apps/portal/src/lib/api/counseling.ts and mounts the /counselor and /portal/counseling route tables)';

type Ctor = { name: string; prototype: object };

interface RestrictedLoad {
  counseling: Ctor[];
  disciplinary: Ctor[];
  studentsProfile: Ctor;
}

/** The three units as a runtime under `nodeEnv` evaluates them. */
function loadUnder(nodeEnv: string): RestrictedLoad {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = nodeEnv;
  let loaded: RestrictedLoad | undefined;
  try {
    jest.isolateModules(() => {
      const counseling = jest.requireActual<{ CounselingModule: object }>(
        './counseling.module',
      ).CounselingModule;
      const disciplinary = jest.requireActual<{ DisciplinaryModule: object }>(
        '../disciplinary/disciplinary.module',
      ).DisciplinaryModule;
      loaded = {
        counseling: readModuleGraph(counseling).controllers as Ctor[],
        disciplinary: readModuleGraph(disciplinary).controllers as Ctor[],
        studentsProfile: jest.requireActual<{
          StudentsProfileController: Ctor;
        }>('../students/students-profile.controller').StudentsProfileController,
      };
    });
  } finally {
    process.env.NODE_ENV = previous;
  }
  return loaded!;
}

const LEGACY_STUDENT_HANDLERS = [
  'getCounselingSessions',
  'createCounselingSession',
];

const routeOf = (controller: Ctor, name: string): unknown =>
  Reflect.getMetadata(
    PATH_METADATA,
    Reflect.get(controller.prototype, name) as object,
  );

describe('feature 10 FR-009: counseling absence from the production artifact', () => {
  it(`FR-009 ${NOT_PROVEN}: a release-restricted runtime registers no counseling controller or legacy counseling route, every compiled counseling door is still denied by the profile guard, and the test runtime keeps them`, () => {
    // Backend absence in a release-restricted runtime.
    const restricted = loadUnder('production');
    expect(restricted.counseling).toEqual([]);
    const disciplinaryNames = restricted.disciplinary.map((c) => c.name);
    expect(disciplinaryNames.length).toBeGreaterThan(10);
    expect(disciplinaryNames).not.toContain('DisciplinaryCounselingController');
    expect(
      LEGACY_STUDENT_HANDLERS.map((name) =>
        routeOf(restricted.studentsProfile, name),
      ),
    ).toEqual([undefined, undefined]);
    // A non-counseling handler of the same controller keeps its route.
    expect(routeOf(restricted.studentsProfile, 'getCoursesCount')).toBe(
      ':id/courses-count',
    );

    // The guard half: the active profile enables nothing, and every compiled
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
      [StudentsProfileController, LEGACY_STUDENT_HANDLERS],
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

    // The test runtime (this registry) keeps every counseling route, so the
    // absence above comes from the release-restricted runtime.
    expect(disciplinary).toContain(DisciplinaryCounselingController);
    expect(students).toContain(StudentsProfileController);
    expect(counseling.length).toBeGreaterThanOrEqual(14);
    expect(
      LEGACY_STUDENT_HANDLERS.map((name) =>
        routeOf(StudentsProfileController, name),
      ),
    ).toEqual(['counseling/sessions', 'counseling/sessions']);
  });
});
