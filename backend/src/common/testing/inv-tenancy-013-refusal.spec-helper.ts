/**
 * INV-TENANCY-013 test support: render a refusal through the real global
 * HttpExceptionFilter and return the exact bytes a client would receive.
 *
 * Every request-scoped input the filter reads (path, method, request id and
 * the clock) is held fixed, so two refusals serialize to the same string only
 * when the exception itself is identical. Specs use it to prove a
 * sibling-school, another tenant's and a nonexistent id are byte-identical.
 */
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { HttpExceptionFilter } from '../filters/http-exception.filter';

const FIXED_PATH = '/api/v1/inv-tenancy-013/target';
const FIXED_REQUEST_ID = 'inv-tenancy-013-request';
const FIXED_INSTANT = '2026-01-01T00:00:00.000Z';

export interface RenderedRefusal {
  readonly status: number;
  readonly raw: string;
}

/** Await a rejected call and render its error as the client sees it. */
export async function renderRefusal(
  call: Promise<unknown>,
): Promise<RenderedRefusal> {
  const error = await call.then(
    () => {
      throw new Error('INV-TENANCY-013: expected a refusal, got a result');
    },
    (refusal: unknown) => refusal,
  );
  let status = 0;
  let payload: unknown = null;
  const response = {
    headersSent: false,
    setHeader: () => undefined,
    status: (code: number) => {
      status = code;
      return {
        json: (body: unknown) => {
          payload = body;
        },
      };
    },
  };
  const request = {
    path: FIXED_PATH,
    url: FIXED_PATH,
    method: 'GET',
    headers: { 'x-request-id': FIXED_REQUEST_ID },
  };
  const clock = jest
    .spyOn(Date.prototype, 'toISOString')
    .mockReturnValue(FIXED_INSTANT);
  try {
    new HttpExceptionFilter().catch(
      error,
      new ExecutionContextHost([request, response]),
    );
  } finally {
    clock.mockRestore();
  }
  return { status, raw: JSON.stringify(payload) };
}
