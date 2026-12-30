import { BadRequestException, HttpStatus } from '@nestjs/common';
import { ProviderCustodyController } from './provider-custody.controller';
import { OAUTH_RETURN_ROUTE } from './provider-custody.helper';

const req = (cookie?: string) =>
  ({
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    headers: cookie ? { cookie } : {},
  }) as never;

describe('ProviderCustodyController', () => {
  const oauth = {
    start: jest.fn(),
    callback: jest.fn(),
    disconnect: jest.fn(),
  };
  const ctrl = new ProviderCustodyController(oauth as never);
  beforeEach(() => jest.resetAllMocks());

  it('start scopes by JWT tenant/principal and issues a browser binding cookie', async () => {
    oauth.start.mockResolvedValue({ url: 'https://x' });
    const res = { cookie: jest.fn(), setHeader: jest.fn(), append: jest.fn() };
    const out = await ctrl.start(
      { provider: 'google' } as never,
      { account_ref: 'acct' } as never,
      req(),
      res as never,
    );
    expect(out).toEqual({ url: 'https://x' });
    const [who, provider, account, binding] = oauth.start.mock.calls[0];
    expect(who).toEqual({ tenantId: 'tenant-1', principalId: 'user-1' });
    expect(provider).toBe('google');
    expect(account).toBe('acct');
    expect(typeof binding).toBe('string');
  });

  it('callback redirects to the fixed portal route only after completion', async () => {
    oauth.callback.mockResolvedValue(undefined);
    const res = {
      redirect: jest.fn(),
      clearCookie: jest.fn(),
      cookie: jest.fn(),
      setHeader: jest.fn(),
      append: jest.fn(),
    };
    const { issueBrowserBinding } = jest.requireActual(
      './provider-custody-cookie.helper',
    );
    const holder = {
      cookie: jest.fn(),
      setHeader: jest.fn(),
      append: jest.fn(),
    };
    const binding = issueBrowserBinding(holder as never);
    const header = holder.cookie.mock.calls[0]
      ? `${holder.cookie.mock.calls[0][0]}=${holder.cookie.mock.calls[0][1]}`
      : String(
          holder.setHeader.mock.calls[0]?.[1] ??
            holder.append.mock.calls[0]?.[1],
        ).split(';')[0];
    await ctrl.callback(
      { state: 's', code: 'c' } as never,
      req(header),
      res as never,
    );
    expect(oauth.callback).toHaveBeenCalledWith(
      { tenantId: 'tenant-1', principalId: 'user-1' },
      's',
      'c',
      binding,
    );
    expect(res.redirect).toHaveBeenCalledWith(
      HttpStatus.FOUND,
      OAUTH_RETURN_ROUTE,
    );
  });

  it('disconnect requires an idempotency key', async () => {
    await expect(
      ctrl.disconnect({ provider: 'google' } as never, undefined, req()),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(oauth.disconnect).not.toHaveBeenCalled();
  });

  it('disconnect delegates with the actor scope', async () => {
    oauth.disconnect.mockResolvedValue({ ok: true });
    const out = await ctrl.disconnect(
      { provider: 'google' } as never,
      'key-12345678',
      req(),
    );
    expect(out).toEqual({ ok: true });
    expect(oauth.disconnect).toHaveBeenCalledWith(
      { tenantId: 'tenant-1', principalId: 'user-1' },
      'google',
    );
  });
});
