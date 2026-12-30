// INV-VERIFY-024-TOPOLOGY: Verifies the backend OAuth return route is the route the portal route table mounts and the app has no basename.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Feature 73 US-73.2: the delegated-OAuth callback returns to one fixed portal
 * route that reads status from the API, never from the URL. The backend
 * constant and the mounted portal route must agree (the portal BrowserRouter
 * has no basename), and the view reads no query string.
 */

// This file lives at src/pages/settings/integrations-settings/.
const SRC = join(__dirname, '..', '..', '..');
const REPO = join(SRC, '..', '..', '..');

const backendHelper = readFileSync(
  join(REPO, 'backend', 'src', 'integrations', 'provider-custody.helper.ts'),
  'utf8',
);
const routes = readFileSync(join(SRC, 'routes', 'shared.routes.tsx'), 'utf8');
const app = readFileSync(join(SRC, 'App.tsx'), 'utf8');
const viewFiles = [
  join(SRC, 'pages', 'settings', 'IntegrationsSettings.tsx'),
  join(__dirname, 'IntegrationListItem.tsx'),
  join(__dirname, 'ConnectIntegrationDialog.tsx'),
  join(__dirname, 'DisconnectIntegrationDialog.tsx'),
  join(__dirname, 'integrations-settings-api.ts'),
  join(__dirname, 'integration-status.ts'),
].map((p) => readFileSync(p, 'utf8'));

describe('US-73.2 fixed OAuth return route', () => {
  it('the backend return route is the mounted portal integrations route', () => {
    const match = backendHelper.match(/OAUTH_RETURN_ROUTE\s*=\s*'([^']+)'/);
    expect(match).not.toBeNull();
    const route = match![1];
    expect(route).toBe('/settings/integrations');
    expect(routes).toContain(`rbacRoute("${route}", IntegrationsSettings)`);
    expect(app).not.toMatch(/basename/);
  });

  it('the view reads status from the API, never from the URL', () => {
    for (const text of viewFiles) {
      expect(text).not.toMatch(/useSearchParams|location\.search|URLSearchParams|location\.hash/);
    }
  });
});
