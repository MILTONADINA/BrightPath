// Pages Function for the same-origin /api BFF (INV-SEC-049). The logic lives in
// src/lib/bff/api-proxy.ts so it is unit-tested; this file only wires it to Pages.
import { proxyApiRequest, type ApiProxyEnv } from '../../src/lib/bff/api-proxy';

export const onRequest = (context: { request: Request; env: ApiProxyEnv }): Promise<Response> =>
  proxyApiRequest(context.request, context.env);
