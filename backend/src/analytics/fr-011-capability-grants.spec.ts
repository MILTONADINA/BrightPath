import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../auth/roles.decorator';
import { LMS_ANALYTICS_RECOGNITION_CAPABILITIES } from '../common/capabilities/lms-analytics-recognition.capabilities';
import type { LmsAnalyticsRecognitionCapability } from '../common/capabilities/lms-analytics-recognition.capabilities';
import {
  ANALYTICS_CAPABILITY_KEY,
  AnalyticsCapabilityGrantSource,
  AnalyticsCapabilityGuard,
  DenyAllAnalyticsCapabilityGrantSource,
  RequiresCapability,
} from './analytics-capability.guard';
import {
  capabilityAccessContext,
  scopeOf,
} from './analytics-capability-context.helper';
import { assertCapabilityStudentAccess } from './analytics-capability-student.helper';
import { AnalyticsCollectionPolicyController } from './analytics-collection-policy.controller';
import { ParticipationContestsController } from './participation-contests.controller';
import { ParticipationIndicatorContestsController } from './participation-indicator-contests.controller';
import { ParticipationIndicatorsController } from './participation-indicators.controller';
import { RecognitionAudienceController } from './recognition-audience.controller';
import { RecognitionController } from './recognition.controller';
import { RecognitionDefinitionsController } from './recognition-definitions.controller';
import { SupportCuesReviewController } from './support-cues-review.controller';
import { SupportCuesController } from './support-cues.controller';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

/**
 * FR-011 (feature 63, CTO 10:20): authority for the indicator, cue, contest,
 * policy and recognition operations is a capability grant, deny-by-default
 * under OWNER-GRANT-001. No role array decides any of these routes.
 */
describe('FR-011 capability grants for feature-63 operations', () => {
  const TENANT = 'tenant-1';
  const USER = 'user-1';
  const CONTROLLERS = [
    AnalyticsCollectionPolicyController,
    ParticipationContestsController,
    // FR-003 spec path POST /analytics/participation/indicators/:valueId/contests
    ParticipationIndicatorContestsController,
    ParticipationIndicatorsController,
    RecognitionAudienceController,
    RecognitionController,
    RecognitionDefinitionsController,
    SupportCuesController,
    SupportCuesReviewController,
  ];

  function handlers() {
    return CONTROLLERS.flatMap((controller) =>
      Object.getOwnPropertyNames(controller.prototype)
        .filter((name) => name !== 'constructor')
        .map((name) => ({
          label: `${controller.name}.${name}`,
          handler: controller.prototype[name] as (...a: never[]) => unknown,
          controller,
        })),
    );
  }

  function contextFor(
    handler: unknown,
    controller: unknown,
    request: Record<string, unknown>,
  ) {
    return {
      getHandler: () => handler,
      getClass: () => controller,
      switchToHttp: () => ({ getRequest: () => request }),
    } as never;
  }

  function guard(source: AnalyticsCapabilityGrantSource) {
    return new AnalyticsCapabilityGuard(new Reflector(), source);
  }

  function grantSource(
    table: Partial<
      Record<
        LmsAnalyticsRecognitionCapability,
        { tenantWide: boolean; organizationIds: string[] }
      >
    >,
  ): AnalyticsCapabilityGrantSource {
    return {
      grantedScope: async (_t, _u, capability) => table[capability] ?? null,
    };
  }

  it('FR-011 every route declares a catalogued capability and no role array', () => {
    const routes = handlers().filter(
      ({ handler }) => Reflect.getMetadata('path', handler) !== undefined,
    );
    // 12 original routes + FR-005 spec path GET /analytics/support-cues +
    // FR-003 spec path POST /analytics/participation/indicators/:valueId/contests.
    expect(routes).toHaveLength(14);
    for (const { handler, label } of routes) {
      const declared = Reflect.getMetadata(
        ANALYTICS_CAPABILITY_KEY,
        handler,
      ) as string[] | undefined;
      expect({ label, declared: declared?.length }).toEqual({
        label,
        declared: expect.any(Number),
      });
      for (const capability of declared ?? []) {
        expect(LMS_ANALYTICS_RECOGNITION_CAPABILITIES).toContain(capability);
      }
      expect({ label, roles: Reflect.getMetadata(ROLES_KEY, handler) }).toEqual(
        { label, roles: undefined },
      );
    }
  });

  it('FR-011 refuses every route while no grant source exists', async () => {
    const denyAll = guard(new DenyAllAnalyticsCapabilityGrantSource());
    expect(
      Array.from(
        handlers().filter(
          ({ handler: h }) => Reflect.getMetadata('path', h) !== undefined,
        ),
      ).length,
    ).toBeGreaterThan(0);
    for (const { handler, controller } of handlers().filter(
      ({ handler: h }) => Reflect.getMetadata('path', h) !== undefined,
    )) {
      const request = { user: { sub: USER, tenant_id: TENANT } };
      await expect(
        denyAll.canActivate(contextFor(handler, controller, request)),
      ).rejects.toMatchObject({ response: { code: 'CAPABILITY.NOT_GRANTED' } });
      expect(request).not.toHaveProperty('capabilityGrants');
    }
  });

  it('FR-011 refuses a handler that declares no capability', async () => {
    class Undeclared {
      route(): void {}
    }
    await expect(
      guard(grantSource({})).canActivate(
        contextFor(Undeclared.prototype.route, Undeclared, {
          user: { sub: USER, tenant_id: TENANT },
        }),
      ),
    ).rejects.toMatchObject({ response: { code: 'CAPABILITY.NOT_DECLARED' } });
  });

  it('FR-011 takes the tenant from the verified user and refuses a missing one', async () => {
    class Gated {
      @RequiresCapability('recognition.award.publish')
      route(): void {}
    }
    const allow = grantSource({
      'recognition.award.publish': {
        tenantWide: false,
        organizationIds: ['school-a'],
      },
    });
    await expect(
      guard(allow).canActivate(
        contextFor(Gated.prototype.route, Gated, { user: { sub: USER } }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'CAPABILITY.CONTEXT_REQUIRED' },
    });
  });

  it('FR-011 an empty-school grant is not a grant', async () => {
    class Gated {
      @RequiresCapability('recognition.award.publish')
      route(): void {}
    }
    await expect(
      guard(
        grantSource({
          'recognition.award.publish': {
            tenantWide: false,
            organizationIds: [],
          },
        }),
      ).canActivate(
        contextFor(Gated.prototype.route, Gated, {
          user: { sub: USER, tenant_id: TENANT },
        }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('FR-011 keeps each capability scope separate so one grant never widens another', async () => {
    class Gated {
      @RequiresCapability(
        'recognition.audience.read',
        'recognition.audience.read_assigned',
      )
      route(): void {}
    }
    const request: Record<string, unknown> = {
      user: { sub: USER, tenant_id: TENANT },
    };
    const allow = guard(
      grantSource({
        'recognition.audience.read': {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
        'recognition.audience.read_assigned': {
          tenantWide: false,
          organizationIds: ['school-b'],
        },
      }),
    );
    await allow.canActivate(contextFor(Gated.prototype.route, Gated, request));
    const context = capabilityAccessContext(request as never);
    expect(
      scopeOf(context, 'recognition.audience.read').organizationIds,
    ).toEqual(['school-a']);
    expect(
      scopeOf(context, 'recognition.audience.read_assigned').organizationIds,
    ).toEqual(['school-b']);
    expect(context.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [],
    });
    expect(scopeOf(context, 'recognition.audience.read_own')).toEqual({
      tenantWide: false,
      organizationIds: [],
    });
  });

  it('FR-011 a request the guard did not admit has no service context', () => {
    expect(() =>
      capabilityAccessContext({
        user: { sub: USER, tenant_id: TENANT },
      } as never),
    ).toThrow(ForbiddenException);
  });

  describe('assignment-bound student access', () => {
    const SCOPE = { tenantWide: false, organizationIds: ['school-a'] };

    function prisma(opts: {
      organizationId: string;
      sections: string[];
      assignedSection: string | null;
    }) {
      return staffedAt(
        {
          students: {
            findFirst: jest.fn().mockResolvedValue({
              id: 's1',
              organization_id: opts.organizationId,
            }),
          },
          student_enrollments: {
            findMany: jest
              .fn()
              .mockResolvedValue(
                opts.sections.map((class_section_id) => ({ class_section_id })),
              ),
          },
          staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
          class_sections: {
            findFirst: jest.fn(async ({ where }: { where: { id: string } }) =>
              where.id === opts.assignedSection ? { id: where.id } : null,
            ),
          },
          timetable_entries: { findFirst: jest.fn().mockResolvedValue(null) },
          class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
        },
        'school-a',
        'school-b',
      );
    }

    const input = (assignmentBound: boolean) => ({
      tenantId: TENANT,
      userId: USER,
      studentId: 's1',
      scope: SCOPE,
      assignmentBound,
    });

    it('FR-011 a school-leaf grant reads a learner in its school without an assignment', async () => {
      const db = prisma({
        organizationId: 'school-a',
        sections: [],
        assignedSection: null,
      });
      await expect(
        assertCapabilityStudentAccess(db as never, input(false)),
      ).resolves.toEqual({ id: 's1', organization_id: 'school-a' });
      expect(db.students.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: TENANT }),
        }),
      );
    });

    it('FR-011 an assignment-bound grant needs a current assignment to the learner class', async () => {
      const assigned = prisma({
        organizationId: 'school-a',
        sections: ['sec-1', 'sec-2'],
        assignedSection: 'sec-2',
      });
      await expect(
        assertCapabilityStudentAccess(assigned as never, input(true)),
      ).resolves.toMatchObject({ id: 's1' });
      const unassigned = prisma({
        organizationId: 'school-a',
        sections: ['sec-1'],
        assignedSection: null,
      });
      await expect(
        assertCapabilityStudentAccess(unassigned as never, input(true)),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('FR-011 a grant for one school never reads a learner of another school', async () => {
      const db = prisma({
        organizationId: 'school-b',
        sections: ['sec-1'],
        assignedSection: 'sec-1',
      });
      await expect(
        assertCapabilityStudentAccess(db as never, input(true)),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(db.student_enrollments.findMany).not.toHaveBeenCalled();
    });
  });
});
