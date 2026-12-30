import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import type { Page } from '@playwright/test';

const PORTAL_ROOT = fileURLToPath(new URL('../', import.meta.url));
const CLIENT_MODULE = '/__list-a-portal-client.mjs';
let bundled: Promise<string> | undefined;

/** Bundle the ACTUAL portal client, not a reimplementation of its transport.
 * envFile/configFile=false prevents loading local credentials or starting Vite.
 * Only this JS module is fulfilled locally; /api traffic is NEVER intercepted.
 * Works against a built staging portal, where /src/... is not served.
 */
export function portalClientBundle(): Promise<string> {
  bundled ??= (async () => {
    const result = await build({
      root: PORTAL_ROOT, configFile: false, envFile: false, publicDir: false,
      logLevel: 'error',
      resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
      define: { 'process.env.NODE_ENV': '"production"' },
      build: {
        write: false, minify: false,
        lib: { entry: fileURLToPath(new URL('../src/lib/api/backendApi.ts', import.meta.url)), formats: ['es'] },
        rollupOptions: { output: { inlineDynamicImports: true } },
      },
    });
    const results = Array.isArray(result) ? result : [result];
    const chunks = results.flatMap((item) => 'output' in item ? item.output : [])
      .filter((item) => item.type === 'chunk');
    if (chunks.length !== 1) throw new Error('Expected one bundled portal API module');
    return chunks[0].code;
  })();
  return bundled;
}

export interface PortalAnswer { status: number; json: unknown }
export interface PortalRequest {
  method: 'GET' | 'POST' | 'PUT';
  path: string;
  body?: Record<string, unknown>;
}

/** Run the production client inside this role's page, with its cookie and CSRF contract. */
export async function portalBff(page: Page, input: PortalRequest): Promise<PortalAnswer> {
  const code = await portalClientBundle();
  await page.route(`**${CLIENT_MODULE}`, (route) => route.fulfill({
    status: 200, contentType: 'text/javascript', body: code,
  }));
  try {
    return await page.evaluate(async ({ input, modulePath }) => {
      const client: { backendApi: { request: (request: object) => Promise<{ status: number; data: unknown }> } } =
        await import(/* @vite-ignore */ modulePath);
      const intent = input.body?.intent_id;
      try {
        const response = await client.backendApi.request({
          method: input.method, url: input.path, data: input.body,
          headers: typeof intent === 'string' ? { 'Idempotency-Key': intent } : {},
        });
        return { status: response.status, json: response.data };
      } catch (error: unknown) {
        // Keep errors on the production error path: treating them as successes
        // unwraps the canonical { success: false, data: null, error } to null.
        // Return ONLY the HTTP answer, never Axios config/headers/credentials.
        if (typeof error !== 'object' || error === null || !('response' in error)) throw error;
        const response = error.response;
        if (typeof response !== 'object' || response === null ||
            !('status' in response) || typeof response.status !== 'number' || !('data' in response)) throw error;
        return { status: response.status, json: response.data };
      }
    }, { input, modulePath: CLIENT_MODULE });
  } finally {
    await page.unroute(`**${CLIENT_MODULE}`);
  }
}
