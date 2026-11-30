import type { APIRequestContext } from '@playwright/test';

/**
 * The UX harness (src/tests/ux/harness) and the audit module the real-route scans import
 * (src/lib/ux/ux-a11y-audit.ts) are source files that only the Vite dev server serves. A deployed
 * build (staging behind Caddy, `pnpm preview`) answers those paths with the SPA index, so the harness
 * never sets `__uxHarnessReady` and every wait runs into the test timeout (staging record 2026-11-29,
 * F21 and F24). This probe lets a spec skip with a stated reason instead of timing out.
 */
export const UX_HARNESS_PATH = '/src/tests/ux/harness/ux-harness.html';
export const UX_AUDIT_MODULE_PATH = '/src/lib/ux/ux-a11y-audit.ts';

export async function uxHarnessServed(request: APIRequestContext): Promise<boolean> {
  const response = await request.get(UX_HARNESS_PATH).catch(() => null);
  if (!response?.ok()) return false;
  return (await response.text()).includes('BrightPath UX harness');
}

export async function uxAuditModuleServed(request: APIRequestContext): Promise<boolean> {
  const response = await request.get(UX_AUDIT_MODULE_PATH).catch(() => null);
  if (!response?.ok()) return false;
  return /javascript|typescript/i.test(response.headers()['content-type'] ?? '');
}

export const UX_HARNESS_NOT_SERVED =
  'NOT VERIFIED here: this deployment does not serve the UX harness source (only the Vite dev server does).';
