/** INV-SEC-260: disjoint scope, exactly one fence, no result rewriting. */
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { of, lastValueFrom } from 'rxjs';
import { BffRoute } from '../auth/bff-route-mode.decorator';
import { ReleaseAuthorityFenceInterceptor } from './release-authority-fence.interceptor';
import {
  ApplicationResponseFenceInterceptor,
  BffResponseFenceInterceptor,
} from './release-response-scope.interceptor';

class Routes {
  @BffRoute('login')
  login() {}
  scheduled() {}
}
@BffRoute('principal')
class BffController {
  current() {}
}

describe('release response scope', () => {
  const result = {
    ok: false,
    outcome: 'SCHEMA_PENDING',
    counters: { claimed: 2, providerConfigured: false },
  };
  const observable = of(result);
  const next = { handle: jest.fn(() => observable) };
  const fenced = of('frozen');
  const fence = { intercept: jest.fn(() => fenced) };
  let outer: BffResponseFenceInterceptor;
  let inner: ApplicationResponseFenceInterceptor;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      providers: [
        ReleaseAuthorityFenceInterceptor,
        BffResponseFenceInterceptor,
        ApplicationResponseFenceInterceptor,
      ],
    })
      .overrideProvider(ReleaseAuthorityFenceInterceptor)
      .useValue(fence)
      .compile();
    outer = module.get(BffResponseFenceInterceptor);
    inner = module.get(ApplicationResponseFenceInterceptor);
    await module.close();
  });
  beforeEach(() => jest.clearAllMocks());

  it.each([
    [Routes, Routes.prototype.login],
    [BffController, BffController.prototype.current],
  ])(
    'fences BFF handler or controller metadata only at the outer boundary: %p',
    (controller, handler) => {
      const context = new ExecutionContextHost([{}, {}], controller, handler);
      context.setType('http');
      expect(outer.intercept(context, next)).toBe(fenced);
      expect(fence.intercept).toHaveBeenCalledWith(context, next);
      expect(inner.intercept(context, next)).toBe(observable);
      expect(fence.intercept).toHaveBeenCalledTimes(1);
      expect(next.handle).toHaveBeenCalledTimes(1);
    },
  );

  it.each(['http', 'rpc'])(
    'passes non-BFF %s output by identity and leaves the original application fence in charge',
    async (type) => {
      const context = new ExecutionContextHost(
        [{}, {}],
        Routes,
        Routes.prototype.scheduled,
      );
      context.setType(type);
      const passed = outer.intercept(context, next);
      expect(passed).toBe(observable);
      expect(await lastValueFrom(passed)).toBe(result);
      expect(fence.intercept).not.toHaveBeenCalled();
      expect(inner.intercept(context, next)).toBe(fenced);
      expect(fence.intercept).toHaveBeenCalledWith(context, next);
      expect(fence.intercept).toHaveBeenCalledTimes(1);
      expect(next.handle).toHaveBeenCalledTimes(1);
    },
  );
});
