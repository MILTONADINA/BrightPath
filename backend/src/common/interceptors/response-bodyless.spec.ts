/** INV-SEC-261: zero-byte responses must not acquire a synthetic envelope. */
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { lastValueFrom, of } from 'rxjs';
import { ResponseInterceptor } from './response.interceptor';

it.each([
  [204, undefined, undefined],
  [
    200,
    undefined,
    { success: true, data: null, meta: { timestamp: expect.any(String) } },
  ],
  [
    204,
    { body: 'over-limit' },
    {
      success: true,
      data: { body: 'over-limit' },
      meta: { timestamp: expect.any(String) },
    },
  ],
  [
    204,
    null,
    { success: true, data: null, meta: { timestamp: expect.any(String) } },
  ],
])(
  'preserves only the empty 204 result (%s, %j)',
  async (statusCode, value, expected) => {
    const responseHeaders = new Map<string, string>();
    const context = new ExecutionContextHost([
      { method: 'POST', user: { id: 'test-user' }, headers: {} },
      {
        statusCode,
        getHeader: (name: string) => responseHeaders.get(name),
        setHeader: (name: string, header: string) =>
          responseHeaders.set(name, header),
      },
    ]);
    const result = await lastValueFrom(
      new ResponseInterceptor().intercept(context, { handle: () => of(value) }),
    );
    expect(result).toEqual(expected);
    expect(responseHeaders.get('Cache-Control')).toContain('no-store');
  },
);
