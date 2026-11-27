import 'reflect-metadata';
import { ForbiddenException, RequestMethod } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { MODULE_METADATA } from '@nestjs/common/constants';
import {
  DenyAllExamCapabilityGrants,
  EXAM_CAPABILITY_KEY,
  ExamCapabilityGrants,
  ExamCapabilityGuard,
  RequiresExamCapability,
} from './university-exam-capability.guard';
import { UNIVERSITY_EXAM_CAPABILITIES } from '../common/capabilities/university-exam.capabilities';
import { UniversityExamsModule } from './university-exams.module';
import { UniversityExamSeatPlansController } from './university-exam-seat-plans.controller';
import { UniversityExamIntegrityController } from './university-exam-integrity.controller';

class Gated {
  @RequiresExamCapability('EXAM_SEAT_PLAN_PUBLISH')
  publish() {}

  open() {}
}

const USER = { tenant_id: 'tenant-1', sub: 'user-1' };

function contextFor(handler: () => void, user: object | undefined) {
  return {
    getHandler: () => handler,
    getClass: () => Gated,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('FR-011/FR-015/FR-017/FR-018 exam capability gate', () => {
  const gated = new Gated();

  it('refuses a gated route when no grant source exists (deny by default)', async () => {
    const guard = new ExamCapabilityGuard(
      new Reflector(),
      new DenyAllExamCapabilityGrants(),
    );
    await expect(
      guard.canActivate(contextFor(gated.publish, USER)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('passes a gated route only when the grant source grants that capability', async () => {
    const has = jest.fn((_t: string, _u: string, capability: string) =>
      Promise.resolve(capability === 'EXAM_SEAT_PLAN_PUBLISH'),
    );
    const grants: ExamCapabilityGrants = { has };
    const guard = new ExamCapabilityGuard(new Reflector(), grants);
    await expect(
      guard.canActivate(contextFor(gated.publish, USER)),
    ).resolves.toBe(true);
    expect(has).toHaveBeenCalledWith(
      'tenant-1',
      'user-1',
      'EXAM_SEAT_PLAN_PUBLISH',
    );
  });

  it('refuses without a tenant or subject even when the grant source would allow', async () => {
    const guard = new ExamCapabilityGuard(new Reflector(), {
      has: () => Promise.resolve(true),
    });
    await expect(
      guard.canActivate(contextFor(gated.publish, { sub: 'user-1' })),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      guard.canActivate(contextFor(gated.publish, undefined)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('does not gate a route that declares no capability', async () => {
    const guard = new ExamCapabilityGuard(
      new Reflector(),
      new DenyAllExamCapabilityGrants(),
    );
    await expect(guard.canActivate(contextFor(gated.open, USER))).resolves.toBe(
      true,
    );
  });

  it('FR-015 seat-plan publication and FR-018 incident decisions carry their capability', () => {
    const cap = (cls: { prototype: object }, name: string) =>
      Reflect.getMetadata(
        EXAM_CAPABILITY_KEY,
        (cls.prototype as Record<string, object>)[name],
      );
    expect(cap(UniversityExamSeatPlansController, 'publishPlan')).toBe(
      'EXAM_SEAT_PLAN_PUBLISH',
    );
    expect(cap(UniversityExamIntegrityController, 'recordIncident')).toBe(
      'EXAM_INTEGRITY_DECIDE',
    );
  });

  it('every mutating route of the feature controllers is capability-gated with a catalogued id', () => {
    // Routes that predate feature 87 keep their role gate until a grant source exists.
    const legacy = new Set([
      'UniversityExamsController',
      'UniversityExamVenuesController',
    ]);
    const controllers: Array<{ name: string; prototype: object }> =
      Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, UniversityExamsModule);
    const ungated: string[] = [];
    for (const cls of controllers) {
      if (legacy.has(cls.name)) continue;
      const proto = cls.prototype as Record<string, unknown>;
      for (const name of Object.getOwnPropertyNames(proto)) {
        const handler = proto[name];
        if (typeof handler !== 'function' || name === 'constructor') continue;
        const method = Reflect.getMetadata('method', handler);
        if (method !== RequestMethod.POST) continue;
        const cap = Reflect.getMetadata(EXAM_CAPABILITY_KEY, handler);
        if (!(UNIVERSITY_EXAM_CAPABILITIES as readonly string[]).includes(cap))
          ungated.push(`${cls.name}.${name}`);
      }
    }
    expect(ungated).toEqual([]);
  });
});
