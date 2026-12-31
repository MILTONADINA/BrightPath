import { PlatformPaymentHttpTransport } from './platform-payment-transport';

const request = {
  method: 'GET' as const,
  url: 'https://api.stripe.com/v1/account',
  headers: {},
  timeoutMs: 20,
};
afterEach(() => jest.restoreAllMocks());
const replaced = () => jest.spyOn(globalThis, 'fetch');

describe('platform absolute-deadline HTTP transport', () => {
  it('INV-MONEY-271 cannot be given another client', async () => {
    const wrapped = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{}'));
    const planted = jest
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('{}'));
    const transport: PlatformPaymentHttpTransport = Reflect.construct(
      PlatformPaymentHttpTransport,
      [planted],
    );
    await transport.request(request);
    expect(planted).not.toHaveBeenCalled();
    expect(wrapped).toHaveBeenCalledTimes(1);
  });
  it('uses the exact request and refuses redirect forwarding', async () => {
    const send = replaced().mockResolvedValue(
      new Response('{"id":"acct_test1"}', { status: 200 }),
    );
    const transport = new PlatformPaymentHttpTransport();
    await expect(
      transport.request({ ...request, method: 'POST', body: 'input' }),
    ).resolves.toEqual({ status: 200, body: { id: 'acct_test1' } });
    expect(send.mock.calls[0][0]).toEqual(new URL(request.url));
    expect(send.mock.calls[0][1]).toMatchObject({
      method: 'POST',
      body: 'input',
      redirect: 'error',
      headers: {},
    });
    expect(send.mock.calls[0][1]?.signal?.aborted).toBe(true);
  });
  it.each([
    { url: 'https://api.safaricom.co.ke/mpesa/stkpush/v1/processrequest' },
    { url: 'http://api.stripe.com/v1/account' },
    { url: 'https://example.test/v1/account' },
    { url: 'https://user:pass@api.stripe.com/v1/account' },
    { url: 'https://api.stripe.com/v1/account#fragment' },
    { timeoutMs: 0 },
    { timeoutMs: 15001 },
    { timeoutMs: 1.5 },
  ])(
    'refuses unsafe destination or budget before transport (%j)',
    async (change) => {
      const send = replaced().mockRejectedValue(new Error('unexpected send'));
      await expect(
        new PlatformPaymentHttpTransport().request({
          ...request,
          ...change,
        }),
      ).rejects.toThrow('PROVIDER_NOT_CONFIGURED');
      expect(send).not.toHaveBeenCalled();
    },
  );
  it('covers the default fetch binding without a real socket', async () => {
    replaced().mockResolvedValue(new Response('{}'));
    await expect(
      new PlatformPaymentHttpTransport().request(request),
    ).resolves.toEqual({ status: 200, body: {} });
  });
  it.each(['headers', 'body', 'trickle'] as const)(
    'bounds a stalled %s by the original deadline',
    async (kind) => {
      const cancelled = jest.fn();
      replaced().mockImplementation(() => {
        if (kind === 'headers') return new Promise(() => undefined);
        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            if (kind === 'trickle') controller.enqueue(Buffer.from('{'));
          },
          cancel: cancelled,
        });
        return Promise.resolve(new Response(body));
      });
      const started = Date.now();
      await expect(
        new PlatformPaymentHttpTransport().request(request),
      ).rejects.toThrow('PROVIDER_OUTCOME_UNKNOWN');
      expect(Date.now() - started).toBeLessThan(1000);
      if (kind !== 'headers') expect(cancelled).toHaveBeenCalled();
    },
  );
  it.each([
    () => Promise.resolve(new Response('x'.repeat(65537))),
    () => Promise.resolve(new Response('not json')),
    () => Promise.resolve(new Response(null, { status: 204 })),
    () => Promise.reject(new Error('socket lost')),
    () =>
      Promise.resolve(
        new Response(
          new ReadableStream({
            start(controller) {
              controller.error(new Error('stream lost'));
            },
          }),
        ),
      ),
  ])('refuses oversized, absent, malformed or failed bodies', async (send) => {
    replaced().mockImplementation(send);
    await expect(
      new PlatformPaymentHttpTransport().request(request),
    ).rejects.toThrow('PROVIDER_OUTCOME_UNKNOWN');
  });
});
