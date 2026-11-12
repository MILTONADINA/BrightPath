import 'reflect-metadata';
import { readFileSync } from 'fs';
import { join } from 'path';
import { DECORATORS } from '@nestjs/swagger';
import { TvetAssessmentsController } from './tvet-assessments.controller';
import { TvetController } from './tvet.controller';
import {
  TvetAssessmentsService,
  TVET_ATTEMPT_COMPONENT_ROUTE,
  legacyAssessmentStoredResult,
} from './tvet-assessments.service';
import {
  TvetCompetencyService,
  TVET_UNIT_VERSION_ROUTE,
} from './tvet-competency.service';
import { TvetService } from './tvet.service';

/**
 * FR-009 (attempts never overwritten in place) and FR-014 (immutable unit
 * versions): the legacy PATCH/DELETE routes refuse with a registered code
 * before any domain read or write, and the legacy POST never derives a result
 * with the hard-coded AND or the failure default.
 */

/** Any property access means the refusal came after a domain read/write. */
const trap = <T>(name: string): T =>
  new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === 'then' || typeof prop === 'symbol') return undefined;
        throw new Error(`${name}.${String(prop)} touched before refusal`);
      },
    },
  ) as T;

const req = {
  user: { sub: 'user-1', tenant_id: 'tenant-1' },
  userRoles: ['admin'],
} as never;

/** Synchronous refusal: the handler throws before returning anything. */
const refusal = (fn: () => unknown) => {
  let out: unknown;
  try {
    out = fn();
  } catch (e) {
    return describeError(e);
  }
  throw new Error(`expected a synchronous refusal, got ${typeof out}`);
};

const describeError = (e: unknown) => {
  const ex = e as {
    code?: string;
    getStatus?: () => number;
    getResponse?: () => { details?: Record<string, unknown> };
  };
  return {
    code: ex.code,
    status: ex.getStatus?.(),
    details: ex.getResponse?.()?.details,
  };
};

const asyncRefusal = async (fn: () => Promise<unknown>) => {
  try {
    await fn();
  } catch (e) {
    return describeError(e);
  }
  throw new Error('expected a refusal');
};

describe('FR-009 legacy in-place assessment mutations refuse', () => {
  const controller = new TvetAssessmentsController(
    trap<TvetService>('tvetService'),
    trap<never>('prisma'),
  );
  const service = new TvetAssessmentsService(trap<never>('prisma'));

  it('PATCH /tvet/assessments/:id refuses 409 before any read', () => {
    const r = refusal(() =>
      controller.updateAssessment('a-1', { theory_result: 'x' } as never, req),
    );
    expect(r).toEqual({
      code: 'COMPETENCY.OUTCOME_IMMUTABLE',
      status: 409,
      details: {
        operation: 'update',
        replacement: TVET_ATTEMPT_COMPONENT_ROUTE,
      },
    });
  });

  it('DELETE /tvet/assessments/:id refuses 409 before any read', () => {
    const r = refusal(() => controller.deleteAssessment('a-1', req));
    expect(r).toEqual({
      code: 'COMPETENCY.OUTCOME_IMMUTABLE',
      status: 409,
      details: {
        operation: 'delete',
        replacement: TVET_ATTEMPT_COMPONENT_ROUTE,
      },
    });
  });

  it('the service methods refuse too, so a direct caller cannot bypass', async () => {
    const update = await asyncRefusal(() =>
      service.updateCompetencyAssessment('a-1', {}, 'tenant-1'),
    );
    const remove = await asyncRefusal(() =>
      service.deleteCompetencyAssessment('a-1', 'tenant-1'),
    );
    expect(update.code).toBe('COMPETENCY.OUTCOME_IMMUTABLE');
    expect(remove.code).toBe('COMPETENCY.OUTCOME_IMMUTABLE');
    expect(remove.status).toBe(409);
  });

  it('the facade delegations refuse without touching the database', async () => {
    const facade = new TvetService(
      new TvetCompetencyService(trap<never>('prisma')),
      service,
      trap<never>('attachments'),
      trap<never>('logbook'),
    );
    const results = await Promise.all([
      asyncRefusal(() => facade.updateCompetencyAssessment('a-1', {}, 't-1')),
      asyncRefusal(() => facade.deleteCompetencyAssessment('a-1', 't-1')),
      asyncRefusal(() => facade.updateCompetencyUnit('u-1', 't-1', {})),
      asyncRefusal(() => facade.deleteCompetencyUnit('u-1', 't-1')),
    ]);
    expect(results.map((r) => r.code)).toEqual([
      'COMPETENCY.OUTCOME_IMMUTABLE',
      'COMPETENCY.OUTCOME_IMMUTABLE',
      'COMPETENCY.UNIT_VERSION_CONFLICT',
      'COMPETENCY.UNIT_VERSION_CONFLICT',
    ]);
  });
});

describe('FR-014 legacy in-place competency-unit mutations refuse', () => {
  const controller = new TvetController(trap<TvetService>('tvetService'));
  const service = new TvetCompetencyService(trap<never>('prisma'));

  it('PATCH /tvet/competency-units/:id refuses 409 before any read', () => {
    const r = refusal(() =>
      controller.updateCompetencyUnit('u-1', { unit_title: 'x' } as never, req),
    );
    expect(r).toEqual({
      code: 'COMPETENCY.UNIT_VERSION_CONFLICT',
      status: 409,
      details: { operation: 'update', replacement: TVET_UNIT_VERSION_ROUTE },
    });
  });

  it('DELETE /tvet/competency-units/:id refuses 409 before any read', () => {
    const r = refusal(() => controller.deleteCompetencyUnit('u-1', req));
    expect(r).toEqual({
      code: 'COMPETENCY.UNIT_VERSION_CONFLICT',
      status: 409,
      details: { operation: 'delete', replacement: TVET_UNIT_VERSION_ROUTE },
    });
  });

  it('the service methods refuse too, so a direct caller cannot bypass', async () => {
    const update = await asyncRefusal(() =>
      service.updateCompetencyUnit('u-1', 'tenant-1', {}),
    );
    const remove = await asyncRefusal(() =>
      service.deleteCompetencyUnit('u-1', 'tenant-1'),
    );
    expect(update.code).toBe('COMPETENCY.UNIT_VERSION_CONFLICT');
    expect(remove.code).toBe('COMPETENCY.UNIT_VERSION_CONFLICT');
    expect(update.status).toBe(409);
  });
});

describe('legacy routes stay documented and marked deprecated', () => {
  const op = (proto: object, method: string) =>
    Reflect.getMetadata(
      DECORATORS.API_OPERATION,
      (proto as Record<string, unknown>)[method] as object,
    ) as { deprecated?: boolean; description?: string };
  it.each([
    [
      TvetAssessmentsController.prototype,
      'updateAssessment',
      TVET_ATTEMPT_COMPONENT_ROUTE,
    ],
    [
      TvetAssessmentsController.prototype,
      'deleteAssessment',
      TVET_ATTEMPT_COMPONENT_ROUTE,
    ],
    [TvetController.prototype, 'updateCompetencyUnit', TVET_UNIT_VERSION_ROUTE],
    [TvetController.prototype, 'deleteCompetencyUnit', TVET_UNIT_VERSION_ROUTE],
  ])(
    '%#: %s is deprecated and points at the replacement',
    (proto, method, route) => {
      const meta = op(proto, method);
      expect(meta.deprecated).toBe(true);
      expect(meta.description).toContain(route);
      const responses = Reflect.getMetadata(
        DECORATORS.API_RESPONSE,
        (proto as unknown as Record<string, object>)[method],
      ) as Record<string, unknown>;
      expect(Object.keys(responses)).toContain('409');
    },
  );
});

describe('FR-009 legacy POST /tvet/assessments never derives by AND', () => {
  it('nothing recorded stays unassessed and one component stays pending', () => {
    expect(legacyAssessmentStoredResult(undefined, undefined)).toBe(
      'unassessed',
    );
    expect(legacyAssessmentStoredResult('', null)).toBe('unassessed');
    expect(legacyAssessmentStoredResult('competent', null)).toBe('pending');
    expect(legacyAssessmentStoredResult(null, 'not_yet_competent')).toBe(
      'pending',
    );
  });

  it.each([
    ['competent', 'competent'],
    ['competent', 'not_yet_competent'],
    ['not_yet_competent', 'not_yet_competent'],
  ])('both components (%s, %s) refuse instead of a hard-coded AND', (t, p) => {
    const r = refusal(() => legacyAssessmentStoredResult(t, p));
    expect(r).toEqual({
      code: 'COMPETENCY.COMPONENT_NOT_IN_RULE',
      status: 422,
      details: { replacement: TVET_ATTEMPT_COMPONENT_ROUTE },
    });
  });

  it('a both-component POST refuses before the target check reads anything', async () => {
    const service = new TvetAssessmentsService(trap<never>('prisma'));
    const r = await asyncRefusal(() =>
      service.createCompetencyAssessment({
        tenant_id: 'tenant-1',
        student_id: 's-1',
        unit_id: 'u-1',
        assessor_id: 'staff-1',
        assessment_date: '2026-03-01',
        theory_result: 'competent',
        practical_result: 'competent',
      } as never),
    );
    expect(r.code).toBe('COMPETENCY.COMPONENT_NOT_IN_RULE');
  });

  it('the service source holds no AND derivation and no failure default', () => {
    const src = readFileSync(
      join(__dirname, 'tvet-assessments.service.ts'),
      'utf8',
    );
    expect(src).not.toMatch(/legacyTvetStoredOverallResult/);
    expect(src).not.toMatch(/['"]not_yet_competent['"]/);
    expect(src).not.toMatch(/competency_assessments\.(update|delete)/);
    const units = readFileSync(
      join(__dirname, 'tvet-competency.service.ts'),
      'utf8',
    );
    expect(units).not.toMatch(/competency_units\.(update|delete)/);
  });
});
