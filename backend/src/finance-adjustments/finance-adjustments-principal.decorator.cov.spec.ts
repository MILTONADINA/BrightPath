import 'reflect-metadata';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { Controller, Get } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FinanceAdjustmentsActor } from './finance-adjustments-principal.decorator';

class Probe {
  handler(@FinanceAdjustmentsActor() _p: unknown) {}
}
Controller()(Probe);
Get()(
  Probe.prototype,
  'handler',
  Object.getOwnPropertyDescriptor(Probe.prototype, 'handler')!,
);

function factory() {
  const meta = Reflect.getMetadata(ROUTE_ARGS_METADATA, Probe, 'handler');
  return (
    Object.values(meta)[0] as { factory: (d: unknown, c: unknown) => unknown }
  ).factory;
}
const ctx = (req: unknown) => ({
  switchToHttp: () => ({ getRequest: () => req }),
});

describe('FinanceAdjustmentsActor', () => {
  it('returns the guard-derived principal', () => {
    const principal = { tenantId: 't1' };
    expect(
      factory()(undefined, ctx({ financeAdjustmentsPrincipal: principal })),
    ).toBe(principal);
  });

  it('fails closed with FINANCE_CAPABILITY_DENIED when the guard did not run', () => {
    try {
      factory()(undefined, ctx({}));
      throw new Error('expected throw');
    } catch (e) {
      expect(e).toBeInstanceOf(DomainException);
      expect(JSON.stringify((e as DomainException).getResponse())).toContain(
        ErrorCode.FINANCE_CAPABILITY_DENIED,
      );
    }
  });
});
