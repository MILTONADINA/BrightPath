import { EventEmitter } from 'node:events';
import * as https from 'node:https';
import {
  normalizeIpv4Literal,
  vetDestinationUrl,
} from '../common/graph-provider-webhook-delivery-policy-helper';
import {
  pinnedHttpsPost,
  pinnedLookup,
  resolveAndVet,
} from '../queues/provider-webhook-delivery.helper';

jest.mock('node:https', () => ({ request: jest.fn() }));

describe('FR-004 resolved-address pinning, redirect denial and literal normalisation', () => {
  it('FR-004 BP-BLUEPRINT-0459-001: re-resolves on every attempt and denies a rebinding answer', async () => {
    const answers = [
      [{ address: '93.184.216.34', family: 4 }],
      [{ address: '169.254.169.254', family: 4 }],
    ];
    const resolver = jest.fn(async () => answers.shift() ?? []);
    const first = await resolveAndVet(
      'https://hooks.example.org/x',
      resolver,
      false,
    );
    const second = await resolveAndVet(
      'https://hooks.example.org/x',
      resolver,
      true,
    );
    expect(first).toEqual(
      expect.objectContaining({ allow: true, vettedAddress: '93.184.216.34' }),
    );
    expect(second).toEqual({ allow: false, reason: 'rebinding' });
    expect(resolver).toHaveBeenCalledTimes(2);
  });

  it('FR-004 BP-BLUEPRINT-0459-001: the socket lookup only ever answers the vetted address', (done) => {
    const lookup = pinnedLookup('93.184.216.34', 4) as unknown as (
      h: string,
      o: object,
      cb: (e: null, a: string, f: number) => void,
    ) => void;
    lookup('hooks.example.org', {}, (_e, address, family) => {
      expect(address).toBe('93.184.216.34');
      expect(family).toBe(4);
      done();
    });
  });

  it('FR-004 BP-BLUEPRINT-0459-001: connects with the pinned lookup and SNI hostname, and reports a 3xx without following it', async () => {
    const req = Object.assign(new EventEmitter(), {
      end: jest.fn(),
      destroy: jest.fn(),
    });
    (https.request as jest.Mock).mockImplementation((options, onResponse) => {
      expect(options.hostname).toBe('hooks.example.org');
      expect(options.servername).toBe('hooks.example.org');
      expect(typeof options.lookup).toBe('function');
      setImmediate(() =>
        onResponse(
          Object.assign(new EventEmitter(), {
            statusCode: 302,
            resume: jest.fn(),
          }),
        ),
      );
      return req;
    });
    const result = await pinnedHttpsPost({
      url: new URL('https://hooks.example.org/in'),
      vettedAddress: '93.184.216.34',
      family: 4,
      headers: {},
      body: '{}',
      timeoutMs: 5000,
    });
    expect(result).toEqual({ kind: 'response', status: 302 });
    expect(https.request).toHaveBeenCalledTimes(1);
  });

  it('FR-004 BP-BLUEPRINT-0459-001: a timeout is reported as timeout (indeterminate), not a status', async () => {
    const req = Object.assign(new EventEmitter(), {
      end: jest.fn(),
      destroy: jest.fn(),
    });
    (https.request as jest.Mock).mockImplementation(() => {
      setImmediate(() => req.emit('timeout'));
      return req;
    });
    await expect(
      pinnedHttpsPost({
        url: new URL('https://h.example.org'),
        vettedAddress: '93.184.216.34',
        family: 4,
        headers: {},
        body: '',
        timeoutMs: 1,
      }),
    ).resolves.toEqual({ kind: 'timeout' });
  });

  it.each([
    'https://2130706433/',
    'https://0x7f.1/',
    'https://0177.0.0.1/',
    'https://[::ffff:7f00:1]/',
  ])(
    'FR-004 BP-BLUEPRINT-0459-001: denies the numeric loopback literal %s',
    (url) => expect(vetDestinationUrl(url).ok).toBe(false),
  );

  it('FR-004 BP-BLUEPRINT-0459-001: rejects an out-of-range literal as malformed', () => {
    expect(normalizeIpv4Literal('256.1.1.1')).toBe('invalid');
    expect(normalizeIpv4Literal('4294967296')).toBe('invalid');
  });
});
