import { DomainException } from '../common/errors/domain.exception';
import { RecoveryController } from './recovery.controller';

function request(origin: string | undefined, ip?: string, remote?: string) {
  return {
    get: jest.fn().mockReturnValue(origin),
    ip,
    socket: { remoteAddress: remote },
  } as never;
}

describe('RecoveryController', () => {
  const recovery = { request: jest.fn().mockResolvedValue({ accepted: true }) };
  const completion = { complete: jest.fn().mockResolvedValue('done') };
  const ctl = new RecoveryController(recovery as never, completion as never);

  beforeEach(() => jest.clearAllMocks());

  it('passes the origin and client address as ceremony context', async () => {
    await expect(
      ctl.request(request('https://app', '1.2.3.4'), {
        email: 'a@b.c',
      } as never),
    ).resolves.toEqual({ accepted: true });
    expect(recovery.request).toHaveBeenCalledWith('a@b.c', {
      origin: 'https://app',
      source: '1.2.3.4',
    });
    const body = { token: 't' } as never;
    await ctl.completeRecovery(
      request('https://app', undefined, '5.6.7.8'),
      body,
    );
    expect(completion.complete).toHaveBeenLastCalledWith('recovery', body, {
      origin: 'https://app',
      source: '5.6.7.8',
    });
    await ctl.completeSetup(request('https://app'), body);
    expect(completion.complete).toHaveBeenLastCalledWith('setup', body, {
      origin: 'https://app',
      source: 'unknown',
    });
  });

  it('G3.5 keys the recovery source on the /64-normalised IPv6 address, not the raw host', async () => {
    await ctl.request(request('https://app', '2001:db8:1:2::1'), {
      email: 'a@b.c',
    } as never);
    expect(recovery.request).toHaveBeenLastCalledWith('a@b.c', {
      origin: 'https://app',
      source: '2001:db8:1:2::/64',
    });
    const body = { token: 't' } as never;
    await ctl.completeRecovery(
      request('https://app', '2001:db8:1:2:ffff::3'),
      body,
    );
    expect(completion.complete).toHaveBeenLastCalledWith('recovery', body, {
      origin: 'https://app',
      source: '2001:db8:1:2::/64',
    });
    await ctl.completeSetup(
      request('https://app', '::ffff:198.51.100.7'),
      body,
    );
    expect(completion.complete).toHaveBeenLastCalledWith('setup', body, {
      origin: 'https://app',
      source: '198.51.100.7',
    });
  });

  it('refuses a request without an Origin before any effect', () => {
    expect(() =>
      ctl.request(request(undefined, '1.1.1.1'), { email: 'a@b.c' } as never),
    ).toThrow(DomainException);
    expect(() => ctl.completeSetup(request(''), {} as never)).toThrow(
      DomainException,
    );
    expect(recovery.request).not.toHaveBeenCalled();
    expect(completion.complete).not.toHaveBeenCalled();
  });
});
