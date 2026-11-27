import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { buildSignedHeaders } from '../common/graph-provider-webhook-delivery-policy-helper';
import { InboundProviderCallbackSeparationGuard } from './inbound-provider-callback-separation.guard';

function ctx(headers: Record<string, string>): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ headers }) }),
  } as unknown as ExecutionContext;
}

describe('US-76.3 inbound provider callbacks are a different contract', () => {
  const tenantSigned = buildSignedHeaders(
    'evt-1',
    1_800_000_000,
    '{"amount":"10.00"}',
    [`bpwhsec_${Buffer.alloc(32, 5).toString('base64')}`],
  );

  it('a valid tenant outbound-webhook signature cannot authenticate an inbound settlement callback', () => {
    const guard = new InboundProviderCallbackSeparationGuard();
    expect(() => guard.canActivate(ctx(tenantSigned))).toThrow(
      UnauthorizedException,
    );
  });

  it('the rejection is identity-opaque', () => {
    try {
      new InboundProviderCallbackSeparationGuard().canActivate(
        ctx(tenantSigned),
      );
      throw new Error('expected a rejection');
    } catch (err) {
      expect((err as UnauthorizedException).getResponse()).toEqual({
        statusCode: 401,
        message: 'Unauthorized',
      });
    }
  });

  it('a provider-authenticated request carrying no tenant material passes to its own verifier', () => {
    expect(
      new InboundProviderCallbackSeparationGuard().canActivate(
        ctx({ authorization: 'Bearer provider' }),
      ),
    ).toBe(true);
  });
});
