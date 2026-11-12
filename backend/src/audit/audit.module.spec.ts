import { AuditModule } from './audit.module';
import { ProductionSignalService } from './production-signal.service';
import { ApiProviderObservabilityController } from './api-provider-observability.controller';
import { ApiProviderObservabilityService } from './api-provider-observability.service';
import { AbuseBudgetService } from '../common/abuse-budget/abuse-budget.service';
import { budgetCounterStore } from '../common/abuse-budget/abuse-budget.spec-helper';
import { evaluateCompletionChain } from './api-provider-observability.helper';
import {
  CURRENT,
  evidenceLinksDouble,
  OP,
  passingTrace,
} from './api-provider-observability.spec-helper';

describe('AuditModule', () => {
  it('should be defined', () => {
    expect(AuditModule).toBeDefined();
  });
});

describe('BPB-API-PROVIDER-OBSERVABILITY journey', () => {
  it('BP-BLUEPRINT-0415-AC-001 completion is computed only by the deterministic evaluator and never by a controller response', async () => {
    const controllers: unknown[] =
      Reflect.getMetadata('controllers', AuditModule) ?? [];
    const providers: unknown[] =
      Reflect.getMetadata('providers', AuditModule) ?? [];
    expect(controllers).toContain(ApiProviderObservabilityController);
    expect(providers).toContain(ApiProviderObservabilityService);

    const noSignal = passingTrace().filter((l) => l.linkKind !== 'signal');
    const noRecovery = passingTrace()
      .filter((l) => l.linkKind !== 'recovery')
      .map((l) => ({ ...l, operationId: 'fees.record' }));
    const whole = passingTrace().map((l) => ({
      ...l,
      operationId: 'zz.complete',
    }));
    const { prisma, calls } = evidenceLinksDouble([
      ...noSignal,
      ...noRecovery,
      ...whole,
    ]);
    const signals = new ProductionSignalService();
    const service = new ApiProviderObservabilityService(
      prisma as never,
      signals,
    );
    jest.spyOn(service, 'currentBinding').mockReturnValue(CURRENT);
    const controller = new ApiProviderObservabilityController(
      service,
      new AbuseBudgetService(budgetCounterStore().prisma as never, signals),
    );

    // The controller call resolves (a 200 response) for every operation...
    const page = await controller.evidence({ limit: 100 } as never, {
      user: { sub: 'reviewer-1' },
    });
    const byOp = Object.fromEntries(page.data.map((d) => [d.operation_id, d]));
    // ...yet only the evaluator's verdict decides completion.
    expect(byOp[OP].completion).toBe('incomplete');
    expect(byOp[OP].reasons).toEqual(['chain_missing:signal']);
    expect(byOp['fees.record'].completion).toBe('incomplete');
    expect(byOp['fees.record'].reasons).toEqual(['chain_missing:recovery']);
    expect(byOp['zz.complete'].completion).toBe('complete');
    for (const verdict of page.data) {
      const own = [...noSignal, ...noRecovery, ...whole].filter(
        (l) => l.operationId === verdict.operation_id,
      );
      expect(verdict.completion).toBe(
        evaluateCompletionChain(verdict.operation_id, own, CURRENT).completion,
      );
    }
    // No stored "done"/completion column is ever read as a verdict.
    for (const call of calls) {
      const selected = Object.keys(call.select ?? {});
      expect(selected).not.toEqual(
        expect.arrayContaining([expect.stringMatching(/complet|done|status/)]),
      );
    }
    expect(page.activates).toBe(false);
  });
});
