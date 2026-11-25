import 'reflect-metadata';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import {
  Controller,
  Delete,
  Logger,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import type { ExecutionContext } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  LEGACY_FINANCE_WRITERS,
  findLegacyFinanceWriter,
  legacyFinanceWritersDisposed,
  normaliseLegacyFinancePath,
} from '../finance-legacy-writers.inventory';
import {
  LegacyFinanceWriterGuard,
  resolveLegacyFinanceRoute,
} from '../legacy/legacy-finance-writer.guard';
import {
  LEGACY_FINANCE_WRITER_KEY,
  LegacyFinanceWriterRoute,
} from '../legacy/legacy-finance-writer.decorator';

const srcRoot = path.resolve(__dirname, '../..');
const DECORATOR = '@LegacyFinanceWriterRoute()';

function controllers(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory())
      return name === 'finance-adjustments' ? [] : controllers(full);
    return name.endsWith('.controller.ts') ? [full] : [];
  });
}

type Handler = {
  controller: string;
  method: string;
  route: string;
  decorated: boolean;
};

/** Every POST/PATCH/DELETE handler in the legacy finance controllers. */
function writeHandlers(): Handler[] {
  const out: Handler[] = [];
  for (const dir of ['finance', 'financial']) {
    for (const file of controllers(path.join(srcRoot, dir))) {
      const text = readFileSync(file, 'utf8');
      const classPath = /@Controller\(\s*'([^']*)'\s*\)/.exec(text)?.[1] ?? '';
      for (const m of text.matchAll(
        /@(Post|Patch|Delete)\(\s*'([^']*)'\s*\)/g,
      )) {
        // The decorator block runs from the HTTP decorator to the method line.
        const rest = text.slice((m.index ?? 0) + m[0].length);
        const sig = /\n {2}(?:async )?[A-Za-z_]\w*\s*\(/.exec(rest);
        const block = sig ? rest.slice(0, sig.index) : rest;
        out.push({
          controller: path.basename(file),
          method: m[1].toUpperCase(),
          route: normaliseLegacyFinancePath(`${classPath}/${m[2]}`),
          // LIVE writers pass their success status: @LegacyFinanceWriterRoute(201).
          decorated: /@LegacyFinanceWriterRoute\((200|201)?\)/.test(block),
        });
      }
    }
  }
  return out;
}

const MONEY_ROUTE =
  /payments|refunds|reconciliation|reconcile|credit-notes|payment-plans/;

/**
 * Write handlers that match MONEY_ROUTE but are deliberately not school-fee
 * legacy writers in the FR-028 inventory. Each carries its reason; a new
 * money-shaped handler that is neither here nor inventoried fails the test.
 */
const NOT_INVENTORIED: Record<string, string> = {
  'POST /finance/payments/verify-receipt':
    'read-only receipt-number uniqueness check (spec inventory, no write)',
  'POST /finance/invoices/:id/payments':
    'platform subscription invoice, not school-fee money',
  'POST /internal/stripe/reconcile-subscription':
    'platform subscription settlement, not school-fee money',
  'POST /finance/payments/:id/reversals':
    'school-fee writer missing from the spec inventory: OQ-S18-LEGACY-002',
  'POST /finance/subscription-payments/stripe/intent':
    'platform subscription payment initiation, not school-fee money',
  'POST /finance/subscription-payments/mpesa/initiate':
    'platform subscription payment initiation, not school-fee money',
  'POST /finance/operations/:id/reconcile':
    'feature 75 provider-operation status query: transitions provider_operation state only, never writes payments, invoices, refunds or credit_notes',
};

function context(controller: object, handler: object): ExecutionContext {
  return {
    getClass: () => controller,
    getHandler: () => handler,
    switchToHttp: () => ({ getRequest: () => ({}) }),
  } as unknown as ExecutionContext;
}

@Controller('finance')
class ProbeController {
  @Post('payments/mtn/initiate')
  @LegacyFinanceWriterRoute()
  mtn() {}

  @Post('payments/airtel/initiate')
  @LegacyFinanceWriterRoute()
  airtel() {}

  @Patch('payments/:id')
  @LegacyFinanceWriterRoute()
  update() {}

  @Delete('refunds/:id')
  @LegacyFinanceWriterRoute()
  remove() {}

  @Post('payments/not-on-inventory')
  @LegacyFinanceWriterRoute()
  stray() {}
}

class FirstGuardProbe {
  canActivate() {
    return true;
  }
}

@Controller('finance')
class OrderProbeController {
  @Post('payments/mtn/initiate')
  @UseGuards(FirstGuardProbe)
  @LegacyFinanceWriterRoute()
  mtn() {}
}

function expectDisabled(run: () => unknown): void {
  let caught: unknown;
  try {
    run();
  } catch (e) {
    caught = e;
  }
  expect(caught).toBeInstanceOf(DomainException);
  expect((caught as DomainException).code).toBe(
    ErrorCode.RELEASE_OPERATION_DISABLED,
  );
  expect((caught as DomainException).getStatus()).toBe(404);
}

describe('FR-028 ledger is the only school-fee money write contract', () => {
  afterEach(() => jest.restoreAllMocks());

  it('is not disposed while any legacy writer is LIVE, so no ledger op is admitted', () => {
    expect(LEGACY_FINANCE_WRITERS.some((w) => w.disposition === 'LIVE')).toBe(
      true,
    );
    expect(legacyFinanceWritersDisposed()).toBe(false);
  });

  it('provider initiation (MTN, Airtel) is DISABLED with Feature 19', () => {
    for (const p of [
      '/finance/payments/mtn/initiate',
      '/finance/payments/airtel/initiate',
    ]) {
      expect(findLegacyFinanceWriter('POST', p)?.disposition).toBe('DISABLED');
    }
  });

  it('inventory entries are unique by method and path', () => {
    const keys = LEGACY_FINANCE_WRITERS.map((w) => `${w.method} ${w.path}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('every money-writing finance handler is on the inventory by method and path', () => {
    const inventory = new Set(
      LEGACY_FINANCE_WRITERS.map((w) => `${w.method} ${w.path}`),
    );
    const missing = writeHandlers()
      .filter((h) => MONEY_ROUTE.test(h.route))
      .map((h) => `${h.method} ${h.route}`)
      .filter((k) => !inventory.has(k) && !(k in NOT_INVENTORIED));
    expect(missing).toEqual([]);
  });

  it('every inventoried route exists in its named controller and carries the decorator', () => {
    const handlers = writeHandlers();
    const problems = LEGACY_FINANCE_WRITERS.flatMap((w) => {
      const h = handlers.find(
        (x) => x.method === w.method && x.route === w.path,
      );
      if (!h) return [`${w.method} ${w.path}: no handler`];
      if (h.controller !== w.controller)
        return [`${w.method} ${w.path}: in ${h.controller}`];
      return h.decorated ? [] : [`${w.method} ${w.path}: decorator missing`];
    });
    expect(problems).toEqual([]);
  });

  it('only inventoried handlers carry the decorator (no stray fail-closed routes)', () => {
    const stray = writeHandlers()
      .filter((h) => h.decorated && !findLegacyFinanceWriter(h.method, h.route))
      .map((h) => `${h.method} ${h.route}`);
    expect(stray).toEqual([]);
  });

  it('resolves the route identity from Nest metadata, not the request', () => {
    expect(
      resolveLegacyFinanceRoute(
        ProbeController,
        ProbeController.prototype.update,
      ),
    ).toEqual({
      method: 'PATCH',
      path: '/finance/payments/:id',
    });
    expect(
      Reflect.getMetadata(
        LEGACY_FINANCE_WRITER_KEY,
        ProbeController.prototype.mtn,
      ),
    ).toBe(true);
  });

  it('the guard denies DISABLED routes with the registered disabled response', () => {
    const guard = new LegacyFinanceWriterGuard();
    expectDisabled(() =>
      guard.canActivate(
        context(ProbeController, ProbeController.prototype.mtn),
      ),
    );
    expectDisabled(() =>
      guard.canActivate(
        context(ProbeController, ProbeController.prototype.airtel),
      ),
    );
    // FR-029: the withdraw/delete route is DISABLED (append-only, reject instead).
    expectDisabled(() =>
      guard.canActivate(
        context(ProbeController, ProbeController.prototype.remove),
      ),
    );
  });

  it('the guard passes LIVE routes through to their existing guards', () => {
    const guard = new LegacyFinanceWriterGuard();
    expect(
      guard.canActivate(
        context(ProbeController, ProbeController.prototype.update),
      ),
    ).toBe(true);
  });

  it('a decorated handler with no inventory entry fails closed', () => {
    const guard = new LegacyFinanceWriterGuard();
    expectDisabled(() =>
      guard.canActivate(
        context(ProbeController, ProbeController.prototype.stray),
      ),
    );
    class Bare {
      handler() {}
    }
    expectDisabled(() =>
      guard.canActivate(context(Bare, Bare.prototype.handler)),
    );
  });

  it('the denial log carries only the route template and a reason code', () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const guard = new LegacyFinanceWriterGuard();
    expect(() =>
      guard.canActivate(
        context(ProbeController, ProbeController.prototype.mtn),
      ),
    ).toThrow();
    const entry = JSON.parse(String(warn.mock.calls[0][0])) as Record<
      string,
      unknown
    >;
    expect(entry).toEqual({
      event: 'finance.access.denied',
      operationId: 'legacy:POST /finance/payments/mtn/initiate',
      reason: 'legacy_disabled',
    });
  });

  it('placed last, the decorator registers its guard before other method guards', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      OrderProbeController.prototype.mtn,
    ) as unknown[];
    expect(guards[0]).toBe(LegacyFinanceWriterGuard);
    expect(guards).toContain(FirstGuardProbe);
  });

  it('a LIVE writer publishes its 2xx next to the disabled 404; a DISABLED writer publishes only the 404', () => {
    @Controller('probe-live')
    class LiveProbeController {
      @Post('live')
      @LegacyFinanceWriterRoute(201)
      live(): void {}

      @Post('off')
      @LegacyFinanceWriterRoute()
      off(): void {}
    }
    const responses = (name: 'live' | 'off') =>
      Object.keys(
        Reflect.getMetadata(
          'swagger/apiResponse',
          LiveProbeController.prototype[name],
        ) ?? {},
      );
    expect(responses('live').sort()).toEqual(['201', '404']);
    expect(responses('off')).toEqual(['404']);
  });

  it('the real provider-initiation handlers place the decorator last (guard runs first)', () => {
    const file = readFileSync(
      path.join(srcRoot, 'finance/finance-gateway-payments.controller.ts'),
      'utf8',
    );
    for (const name of ['mtn', 'airtel']) {
      expect(file).toMatch(
        new RegExp(`${DECORATOR.replace(/[()]/g, '\\$&')}\\n {2}${name}\\(`),
      );
    }
  });
});
