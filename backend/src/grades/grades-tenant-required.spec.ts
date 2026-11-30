import { ForbiddenException } from '@nestjs/common';
import { GradesScaleController } from './grades-scale.controller';
import { GradesWorkflowController } from './grades-workflow.controller';
import { GradesTeacherStatsController } from './grades-teacher-stats.controller';
import { GradesGradingScaleController } from './grades-grading-scale.controller';
import { requireTenantId } from './grades-require-tenant.helper';

/**
 * A caller with no tenant must be refused with ForbiddenException before any
 * service is reached — never coerced to '' and forwarded (cf. 4ea28df4b).
 */
function spies(...names: string[]) {
  return Object.fromEntries(names.map((n) => [n, jest.fn()]));
}

const ID = '11111111-1111-4111-8111-111111111111';
const tenantless = [
  [
    'user without tenant_id',
    {
      user: { sub: 'u-1' },
      organizationScope: { tenantWide: true, organizationIds: [] },
      authorizedRoles: ['admin'],
    },
  ],
  [
    'empty tenant_id',
    {
      user: { sub: 'u-1', tenant_id: '' },
      organizationScope: { tenantWide: true, organizationIds: [] },
      authorizedRoles: ['admin'],
    },
  ],
] as const;

describe('grades controllers reject a missing tenant before any service call', () => {
  describe('requireTenantId', () => {
    it.each([undefined, null, ''])('refuses %p', (value) => {
      expect(() => requireTenantId(value)).toThrow(ForbiddenException);
    });
    it('returns a present tenant unchanged', () => {
      expect(requireTenantId('t-1')).toBe('t-1');
    });
  });

  describe.each(tenantless)('%s', (_label, req) => {
    const r = req as never;

    it('GradesScaleController.saveScaleSettings', () => {
      const grading = spies('saveScaleSettings');
      const c = new GradesScaleController(grading as never);
      expect(() => c.saveScaleSettings({ settings: [] }, r)).toThrow(
        ForbiddenException,
      );
      expect(grading.saveScaleSettings).not.toHaveBeenCalled();
    });

    it('GradesWorkflowController (publish, publishBulk, publishByAssessments, setupGradingSystems)', async () => {
      const svc = spies(
        'publish',
        'publishBulk',
        'publishByAssessments',
        'setupGradingSystems',
      );
      const own = spies('assertCanMutate', 'assertCanMutateMany');
      const c = new GradesWorkflowController(svc as never, own as never);
      await expect(c.publish(ID, r)).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        c.publishBulk({ ids: [ID] } as never, r),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(() =>
        c.publishByAssessments({ assessmentIds: [ID] } as never, r),
      ).toThrow(ForbiddenException);
      expect(() => c.setupGradingSystems({} as never, r)).toThrow(
        ForbiddenException,
      );
      for (const fn of [...Object.values(svc), ...Object.values(own)]) {
        expect(fn).not.toHaveBeenCalled();
      }
    });

    it('GradesTeacherStatsController (assessment-stats, class-performance)', async () => {
      const stats = spies('getAssessmentStats');
      const perf = spies('getClassPerformance');
      const resolver = spies('assertCrossTeacherScope', 'isSameStaff');
      const c = new GradesTeacherStatsController(
        stats as never,
        perf as never,
        resolver as never,
      );
      await expect(c.getAssessmentStats(ID, r)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      await expect(c.getClassPerformance(ID, r)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      for (const fn of [
        ...Object.values(stats),
        ...Object.values(perf),
        ...Object.values(resolver),
      ]) {
        expect(fn).not.toHaveBeenCalled();
      }
    });

    it('GradesGradingScaleController (getScale, getEffectiveScale, upsertBand)', async () => {
      const service = spies('getScale', 'getEffectiveScale', 'upsertBand');
      const c = new GradesGradingScaleController(service as never);
      expect(() => c.getScale(r)).toThrow(ForbiddenException);
      await expect(c.getEffectiveScale(r, {})).rejects.toThrow(
        ForbiddenException,
      );
      expect(() => c.upsertBand({} as never, r)).toThrow(ForbiddenException);
      for (const fn of Object.values(service)) {
        expect(fn).not.toHaveBeenCalled();
      }
    });
  });
});
