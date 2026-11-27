import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import { GUARDS_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import type { ExecutionContext } from '@nestjs/common';
import {
  LMS_CAPABILITIES,
  LMS_CAPABILITY_METADATA_KEY,
  type LmsCapability,
} from '../common/capabilities/lms-content.capabilities';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import { LmsModule } from './lms.module';
import { CourseMaterialsController } from '../academic/course-materials.controller';
import { CourseMaterialsWriteController } from '../academic/course-materials-write.controller';

type Row = { capability: string; enabled: boolean; outcome_id: string };

function guardFor(rows: Row[]) {
  const findMany = jest.fn().mockResolvedValue(rows);
  const prisma = { lms_capability_profile: { findMany } };
  const guard = new LmsCapabilityGuard(new Reflector(), prisma as never);
  return { guard, findMany };
}

/** A context whose handler/class carry the given capability metadata. */
function contextFor(
  capability: LmsCapability | undefined,
  request: Record<string, unknown> = { user: { tenant_id: 't1' } },
): ExecutionContext {
  class Target {
    handler() {}
  }
  if (capability) RequireLmsCapability(capability)(Target);
  return {
    getHandler: () => Target.prototype.handler,
    getClass: () => Target,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

const row = (capability: string, over: Partial<Row> = {}): Row => ({
  capability,
  enabled: true,
  outcome_id: 'OUT-1',
  ...over,
});

describe('LmsCapabilityGuard', () => {
  it('US-66.1: with only the materials operation enabled, every other LMS operation answers the disabled-operation denial', async () => {
    const { guard } = guardFor([row('materials')]);
    await expect(guard.canActivate(contextFor('materials'))).resolves.toBe(
      true,
    );
    for (const capability of LMS_CAPABILITIES.filter(
      (c) => c !== 'materials',
    )) {
      await expect(
        guard.canActivate(contextFor(capability)),
      ).rejects.toMatchObject({
        status: 404,
        response: { code: 'RELEASE.OPERATION.DISABLED' },
      });
    }
  });

  it('FR-001: enabling materials never enables assessment, discussion, analytics, provider or offline', async () => {
    const { guard } = guardFor([row('materials')]);
    for (const capability of [
      'assessment',
      'discussion',
      'analytics',
      'provider',
      'offline',
    ] as const) {
      await expect(
        guard.canActivate(contextFor(capability)),
      ).rejects.toMatchObject({
        status: 404,
      });
    }
  });

  it('FR-002: a tenant with no profile row (any institution taxonomy) has every capability disabled', async () => {
    const { guard, findMany } = guardFor([]);
    for (const capability of LMS_CAPABILITIES) {
      await expect(
        guard.canActivate(contextFor(capability)),
      ).rejects.toMatchObject({
        status: 404,
      });
    }
    // the only input is the tenant's projection rows: no taxonomy is ever read
    expect(findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: 't1',
      enabled: true,
    });
  });

  it('FR-002: adding an approved outcome enables exactly the named operation and no neighbour', async () => {
    const before = guardFor([]);
    await expect(
      before.guard.canActivate(contextFor('discussion')),
    ).rejects.toBeDefined();
    const after = guardFor([row('discussion')]);
    await expect(
      after.guard.canActivate(contextFor('discussion')),
    ).resolves.toBe(true);
    await expect(
      after.guard.canActivate(contextFor('materials')),
    ).rejects.toBeDefined();
  });

  it('FR-002: a row without a selected outcome enables nothing', async () => {
    const { guard } = guardFor([row('materials', { outcome_id: ' ' })]);
    await expect(
      guard.canActivate(contextFor('materials')),
    ).rejects.toMatchObject({
      status: 404,
    });
  });

  it('US-66.1: an undeclared route, or a caller with no tenant, fails closed before any read', async () => {
    const { guard, findMany } = guardFor([row('materials')]);
    await expect(
      guard.canActivate(contextFor(undefined)),
    ).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      guard.canActivate(contextFor('materials', { user: {} })),
    ).rejects.toMatchObject({ status: 404 });
    expect(findMany).not.toHaveBeenCalled();
  });

  it('US-66.1: the denial is byte-identical for every capability and discloses nothing', async () => {
    const { guard } = guardFor([]);
    const bodies = await Promise.all(
      LMS_CAPABILITIES.map((capability) =>
        guard.canActivate(contextFor(capability)).catch((e) => e.getResponse()),
      ),
    );
    expect(new Set(bodies.map((b) => JSON.stringify(b))).size).toBe(1);
    expect(bodies[0]).toEqual({
      code: 'RELEASE.OPERATION.DISABLED',
      message: 'This operation is not available.',
      details: null,
    });
  });

  it('FR-001: every LMS route is guarded and declares exactly one capability (route enumeration)', () => {
    const controllers = [
      ...(Reflect.getMetadata('controllers', LmsModule) as Array<
        new () => object
      >),
      CourseMaterialsController,
      CourseMaterialsWriteController,
    ];
    const unguarded: string[] = [];
    for (const controller of controllers) {
      const classGuards = (Reflect.getMetadata(GUARDS_METADATA, controller) ??
        []) as unknown[];
      const classCapability = Reflect.getMetadata(
        LMS_CAPABILITY_METADATA_KEY,
        controller,
      );
      for (const name of Object.getOwnPropertyNames(controller.prototype)) {
        const handler = (controller.prototype as Record<string, unknown>)[
          name
        ] as object;
        if (typeof handler !== 'function') continue;
        if (Reflect.getMetadata(METHOD_METADATA, handler) === undefined)
          continue;
        const guards = [
          ...classGuards,
          ...((Reflect.getMetadata(GUARDS_METADATA, handler) ??
            []) as unknown[]),
        ];
        const capability =
          Reflect.getMetadata(LMS_CAPABILITY_METADATA_KEY, handler) ??
          classCapability;
        const exempt =
          controller.name === 'LmsContentConfigController' &&
          name === 'capabilities';
        if (exempt) continue;
        if (!guards.includes(LmsCapabilityGuard) || !capability) {
          unguarded.push(`${controller.name}.${name}`);
        }
      }
    }
    expect(unguarded).toEqual([]);
  });

  it('FR-001: separate controllers map to separate capabilities (assessment, discussion, materials)', () => {
    const byController = Object.fromEntries(
      (
        Reflect.getMetadata('controllers', LmsModule) as Array<new () => object>
      ).map((c) => [
        c.name,
        Reflect.getMetadata(LMS_CAPABILITY_METADATA_KEY, c),
      ]),
    );
    expect(byController.LmsAssignmentsController).toBe('assessment');
    expect(byController.LmsSubmissionsController).toBe('assessment');
    expect(byController.LmsForumsController).toBe('discussion');
    expect(byController.LmsMaterialsController).toBe('materials');
    expect(byController.LmsMaterialPublicationController).toBe('materials');
  });
});
