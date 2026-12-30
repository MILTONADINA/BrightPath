/** J055: the platform administrator invitation already has a portal screen. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { screenOperations } from './screen-operations.mjs';

const ROOT = resolve(process.cwd(), '../..');

describe('J055 platform administrator invitation', () => {
  it('is already issued by a routed portal screen through the published operation', () => {
    const called = screenOperations(ROOT, 'apps/portal/src/pages/identity/AdministratorInvitationPage.tsx');
    expect(called).toContain('PlatformAdministratorInvitationsController_issue');
    expect(readFileSync(resolve(ROOT, 'apps/portal/src/routes/identity.routes.tsx'), 'utf8'))
      .toContain('rbacRoute("/platform-admin/administrator-invitations", AdministratorInvitationPage)');
  });
});
