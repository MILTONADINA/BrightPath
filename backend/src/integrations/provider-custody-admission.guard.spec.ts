import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import {
  PROVIDER_CUSTODY_FLAGS,
  PROVIDER_CUSTODY_OPERATION_KEY,
  ProviderCustodyAdmissionGuard,
  providerCustodyOperationAdmitted,
} from './provider-custody-admission.guard';
import { ProviderCustodyController } from './provider-custody.controller';
import { ProviderDecisionsController } from './provider-decisions.controller';
import { FileLifecycleController } from '../files/file-lifecycle.controller';
import { ApiFileIssuanceController } from '../files/api-file-issuance.controller';
import { IntegrationsManagementController } from './integrations-management.controller';
import { ErrorCode } from '../common/errors/error-codes';

function ctx(op?: string) {
  const handler = () => undefined;
  if (op) Reflect.defineMetadata(PROVIDER_CUSTODY_OPERATION_KEY, op, handler);
  return {
    getHandler: () => handler,
    getClass: () => class {},
  } as any;
}

describe('FR-006 / FR-015 provider-custody operations are unreachable in every runtime', () => {
  const guard = new ProviderCustodyAdmissionGuard(new Reflector());

  it('every provider-custody flag is off', () => {
    expect(
      Object.values(PROVIDER_CUSTODY_FLAGS).every((v) => v === false),
    ).toBe(true);
  });

  it.each(Object.keys(PROVIDER_CUSTODY_FLAGS))(
    '%s answers RELEASE.OPERATION.DISABLED (404) even in a test runtime',
    (op) => {
      expect(process.env.NODE_ENV).not.toBe('production');
      try {
        guard.canActivate(ctx(op));
        throw new Error('admitted');
      } catch (e: any) {
        expect(e.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
        expect(e.getStatus()).toBe(404);
      }
    },
  );

  it('an untagged route is denied (wiring error fails closed)', () => {
    expect(() => guard.canActivate(ctx())).toThrow();
    expect(providerCustodyOperationAdmitted(undefined)).toBe(false);
  });

  it('only an explicitly true flag admits', () => {
    expect(providerCustodyOperationAdmitted('x', { x: true })).toBe(true);
    expect(providerCustodyOperationAdmitted('x', {})).toBe(false);
  });

  it('every OAuth, decision, classroom-sync and file-lifecycle handler is tagged and guarded', () => {
    const tagged = (cls: any, method: string) =>
      Reflect.getMetadata(
        PROVIDER_CUSTODY_OPERATION_KEY,
        cls.prototype[method],
      ) ?? Reflect.getMetadata(PROVIDER_CUSTODY_OPERATION_KEY, cls);
    for (const m of ['start', 'callback', 'disconnect']) {
      expect(tagged(ProviderCustodyController, m)).toBe(
        'integrations.delegated_oauth',
      );
    }
    expect(tagged(ProviderDecisionsController, 'listDecisions')).toBe(
      'integrations.provider_decisions.read',
    );
    expect(tagged(FileLifecycleController, 'reject')).toBe(
      'files.quarantine_lifecycle',
    );
    // OP-DEDUP-FILES: promote/attach are now served by the feature 54
    // handlers, which keep the feature 73 custody tag.
    for (const m of ['promote', 'attach']) {
      expect(tagged(ApiFileIssuanceController, m)).toBe(
        'files.quarantine_lifecycle',
      );
    }
    expect(
      tagged(IntegrationsManagementController, 'syncGoogleClassroom'),
    ).toBe('integrations.classroom_sync');
  });
});
