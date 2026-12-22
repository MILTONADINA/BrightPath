/**
 * One mechanism for J129 and J131: the entry-procedure and retention-policy
 * paths are served by the governed lifecycle (feature 33 FR-029, FR-030), not
 * by a second handler that only refuses.
 */
import 'reflect-metadata';
import { RequestMethod, type Type } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { SecurityEntryProceduresController } from './security-entry-procedures.controller';
import { SECURITY_GOVERNANCE_CONTROLLERS } from './security-governance.module';
import { SECURITY_OPS_CONTROLLERS } from './security-ops.module';
import { SecurityRetentionPoliciesController } from './security-retention-policies.controller';

function bindings(controller: Type<object>): string[] {
  const base = String(Reflect.getMetadata(PATH_METADATA, controller));
  const prototype: object = controller.prototype;
  return Object.getOwnPropertyNames(prototype).flatMap((name) => {
    const handler: unknown = Reflect.get(prototype, name);
    if (typeof handler !== 'function') return [];
    const method: unknown = Reflect.getMetadata(METHOD_METADATA, handler);
    if (typeof method !== 'number') return [];
    const path =
      `${base}/${String(Reflect.getMetadata(PATH_METADATA, handler))}`
        .replace(/\/+/g, '/')
        .replace(/\/$/, '');
    return [`${RequestMethod[method]} ${path}`];
  });
}

describe.each([
  ['security-ops/entry-procedures', SecurityEntryProceduresController],
  ['security-ops/retention-policies', SecurityRetentionPoliciesController],
])('%s has one mechanism', (base, lifecycle) => {
  const served = [
    ...SECURITY_OPS_CONTROLLERS,
    ...SECURITY_GOVERNANCE_CONTROLLERS,
  ].flatMap((controller) =>
    bindings(controller)
      .filter((binding) => binding.split(' ')[1].startsWith(base))
      .map((binding) => ({ controller, binding })),
  );

  it('is served only by the lifecycle controller', () => {
    expect(served.map((s) => s.binding).sort()).toEqual([
      `GET ${base}/drafts`,
      `GET ${base}/in-force`,
      `GET ${base}/versions`,
      `POST ${base}/drafts`,
      `POST ${base}/drafts/:draftId/publish`,
    ]);
    for (const { controller } of served) expect(controller).toBe(lifecycle);
  });
});
