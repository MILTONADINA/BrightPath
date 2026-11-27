import { PasskeyController } from './passkey.controller';

describe('PasskeyController route delegation', () => {
  const passkeys = {
    registrationOptions: jest.fn().mockResolvedValue('reg-opts'),
    verifyRegistration: jest.fn().mockResolvedValue('reg-ok'),
    authenticationOptions: jest.fn().mockResolvedValue('auth-opts'),
    verifyAuthentication: jest.fn().mockResolvedValue('exchange'),
  };
  const ctl = new PasskeyController(passkeys as never);

  it('binds registration verification to the guarded principal, tenant defaulting to null', async () => {
    const req = { user: { sub: 'u-1', email: 'a@b.c' } } as never;
    await expect(
      ctl.verifyRegistration(req, { id: 'cred' } as never),
    ).resolves.toBe('reg-ok');
    expect(passkeys.verifyRegistration).toHaveBeenCalledWith(
      { userId: 'u-1', tenantId: null, email: 'a@b.c' },
      { id: 'cred' },
    );
    const tenantReq = {
      user: { sub: 'u-1', tenant_id: 't-1', email: 'a@b.c' },
    } as never;
    await ctl.verifyRegistration(tenantReq, {} as never);
    expect(passkeys.verifyRegistration).toHaveBeenLastCalledWith(
      { userId: 'u-1', tenantId: 't-1', email: 'a@b.c' },
      {},
    );
  });

  it('keys pre-auth options on the client network address with fallbacks', async () => {
    await expect(
      ctl.authenticationOptions(
        { ip: '1.1.1.1', socket: {} } as never,
        {} as never,
      ),
    ).resolves.toBe('auth-opts');
    expect(passkeys.authenticationOptions).toHaveBeenLastCalledWith(
      {},
      '1.1.1.1',
    );
    await ctl.authenticationOptions(
      { socket: { remoteAddress: '2.2.2.2' } } as never,
      {} as never,
    );
    expect(passkeys.authenticationOptions).toHaveBeenLastCalledWith(
      {},
      '2.2.2.2',
    );
    await ctl.authenticationOptions({ socket: {} } as never, {} as never);
    expect(passkeys.authenticationOptions).toHaveBeenLastCalledWith(
      {},
      'unknown',
    );
  });

  it('verifies authentication from the body only', async () => {
    await expect(
      ctl.verifyAuthentication({ ceremony_id: 'c' } as never),
    ).resolves.toBe('exchange');
    expect(passkeys.verifyAuthentication).toHaveBeenCalledWith({
      ceremony_id: 'c',
    });
  });
});
