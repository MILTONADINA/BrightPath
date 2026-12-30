import 'reflect-metadata';
import { readFileSync } from 'fs';
import { resolve } from 'path';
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
import type * as ArtifactBuilder from '../release-artifact/release-artifact.builder';
import type * as ArtifactGraph from '../release-artifact/release-artifact-graph';
import {
  JOB_OPERATION_POLICIES,
  operationPolicyFor,
} from '../queues/job-operation-policy';

/**
 * Feature 10 FR-009 (LB-06-F15): until an accepted release
 * profile enables a counseling operation, its routes, navigation, SDK
 * operations and jobs MUST be absent from the production artifact, and the
 * guard MUST still deny a compiled-but-not-enabled operation.
 *
 * Guard half: FR-009.release-profile-denial.spec.ts for the
 * module, FR-007.legacy-doors.spec.ts for the six legacy doors), and the
 * backend half of absence: in a release-restricted runtime CounselingModule
 * and the `/disciplinary/counseling` door register no controller and the two
 * `/students/counseling/sessions` handlers carry no route
 * (`common/department-family-release.helper.ts`, feature 13 FR-003).
 *
 * CTO-PLAN100-RULINGS-001 maps FR-009 conjunctively to BP-BLUEPRINT-0160-001
 * and BP-BLUEPRINT-0171-001. This is the backend exclusion leg, not evidence
 * of a counseling success path. The complete portal-entry bundle, SDK and
 * navigation leg is counseling-artifact.FR-009.test.ts (host-only Vitest).
 */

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
  it('FR-009 backend module leg: a release-restricted runtime registers no counseling controller or legacy counseling route, every compiled counseling door is still denied by the profile guard, and the test runtime keeps them', () => {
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

  it('FR-009 BP-BLUEPRINT-0160-001 BP-BLUEPRINT-0171-001 backend application leg: no counseling router/OpenAPI or job registration escapes through any AppModule import; development contract remains', async () => {
    const previous = process.env.NODE_ENV;
    let builder: typeof ArtifactBuilder | undefined;
    let application: ArtifactBuilder.ReleaseApplicationNamespace | undefined;
    // Module evaluation creates maintenance timers. This preview constructs no
    // providers and must not leave those timers alive after the metadata scan.
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    process.env.NODE_ENV = 'production';
    try {
      jest.isolateModules(() => {
        builder = jest.requireActual<typeof ArtifactBuilder>(
          '../release-artifact/release-artifact.builder',
        );
        jest
          .requireActual<typeof ArtifactGraph>(
            '../release-artifact/release-artifact-graph',
          )
          .neutralizeEnvValidation();
        application =
          jest.requireActual<ArtifactBuilder.ReleaseApplicationNamespace>(
            '../app.module',
          );
      });
      const artifact = await builder!.createReleaseArtifactModule(
        async () => application!,
      );
      expect(artifact.controllers.length).toBeGreaterThan(100);
      expect(Object.keys(artifact.openapi.paths).length).toBeGreaterThan(100);
      expect(
        artifact.controllers
          .map((c) => c.name)
          .filter((name) => /Counseling|WelfareRecords/.test(name)),
      ).toEqual([]);
      // Include mixed controllers and Swagger-excluded routes: inspect route
      // metadata independently of the OpenAPI document.
      const routerPaths = artifact.controllers.flatMap((controller) => {
        const prefix: unknown = Reflect.getMetadata(PATH_METADATA, controller);
        return Object.getOwnPropertyNames(controller.prototype).flatMap(
          (name) => {
            const handler: unknown = Reflect.get(controller.prototype, name);
            if (name === 'constructor' || typeof handler !== 'function')
              return [];
            const route: unknown = Reflect.getMetadata(PATH_METADATA, handler);
            if (route === undefined) return [];
            return [JSON.stringify([prefix, route])];
          },
        );
      });
      expect(routerPaths.length).toBeGreaterThan(100);
      expect(routerPaths.filter((route) => /counseling/.test(route))).toEqual(
        [],
      );
      expect(
        Object.keys(artifact.openapi.paths).filter((route) =>
          /counseling/.test(route),
        ),
      ).toEqual([]);
      expect(
        artifact.registrations.filter((registration) =>
          /counsel/i.test(
            `${registration.name} ${registration.method} ${registration.target.constructor.name}`,
          ),
        ),
      ).toEqual([]);

      const development = JSON.parse(
        readFileSync(resolve(__dirname, '../../openapi.json'), 'utf8'),
      ) as { paths: Record<string, unknown> };
      expect(
        Object.keys(development.paths).filter((route) =>
          /counseling/.test(route),
        ).length,
      ).toBeGreaterThanOrEqual(25);
    } finally {
      jest.clearAllTimers();
      jest.useRealTimers();
      if (previous === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previous;
    }
  }, 300_000);

  it('FR-009 jobs: the durable dispatch catalogue contains no counseling queue, including internal expiry/share-recheck work', () => {
    expect(Object.keys(JOB_OPERATION_POLICIES).length).toBeGreaterThanOrEqual(
      5,
    );
    expect(
      Object.entries(JOB_OPERATION_POLICIES).filter(([key, value]) =>
        /counsel/i.test(`${key} ${value.queue}`),
      ),
    ).toEqual([]);
    for (const job of [
      'counseling',
      'counseling-hold-expiry',
      'counseling-share-recheck',
    ]) {
      expect(operationPolicyFor(job)).toBeNull();
    }
  });
});
