import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import { AuthController } from '../auth/auth.controller';
import { discoverReleaseControllers } from './adr007-release-inventory.helper';
import {
  requestContext,
  SCHOOL_SCOPE,
  signedGate,
} from './catalogue-owner-pass1.spec-helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from './release-catalogue-gate.helper';

const excluded = [
  'GET /api/v1/me/capabilities',
  'GET /api/v1/users/me/profile',
  'PATCH /api/v1/users/me/profile',
  'GET /api/v1/auth/roles/:userId/contexts',
  'GET /api/v1/auth/roles/:userId/effective',
  'GET /api/v1/auth/roles/contexts',
  'GET /api/v1/auth/roles/identity/:userId',
  'GET /api/v1/auth/roles/identity/by-username',
  'POST /api/v1/auth/roles/permissions/check',
  'POST /api/v1/auth/roles/contexts',
  'PATCH /api/v1/auth/roles/contexts/:id',
  'DELETE /api/v1/auth/roles/contexts/:id',
  'GET /api/v1/audit/search',
  'POST /api/v1/audit/search/snapshots',
  'POST /api/v1/ops/signal-inventories',
  'POST /api/v1/platform/tenants/:tenantId/cancel',
];
const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
it.each(excluded)(
  'keeps unresolved or non-own binding disabled: %s',
  (binding) => {
    expect(
      decideCatalogueGate({
        binding,
        index,
        admitted: new Set(
          RELEASE_CATALOGUE_ENTRIES.map(
            (entry) => entry.catalogue_operation_id,
          ),
        ),
      }),
    ).toMatchObject({ allow: false, reason: 'UNLISTED_BINDING' });
  },
);

it('records why GET profile cannot truthfully be added as an effect-free read', () => {
  const source = readFileSync(
    join(__dirname, '../users/users-profile.service.ts'),
    'utf8',
  );
  const read = source.slice(
    source.indexOf('async getProfile('),
    source.indexOf('async updateProfile('),
  );
  expect(read).toContain('this.prisma.profiles.upsert(');
  expect(read).toContain('create: {');
  expect(read).toContain('where: { id: userId }');
});

it('records that profile update is an account/contact mutation, not a shell read', () => {
  const source = readFileSync(
    join(__dirname, '../users/dto/update-profile.dto.ts'),
    'utf8',
  );
  for (const field of ['full_name', 'phone', 'avatar_url', 'gender'])
    expect(source).toContain(`${field}?: string`);
  expect(source).not.toContain('intent_id');
});

it('typed fixture binds the real store interface without an unsafe class cast', async () => {
  const { gate } = signedGate(
    SCHOOL_SCOPE,
    RELEASE_CATALOGUE_ENTRIES,
    discoverReleaseControllers([AuthController]),
  );
  const context = await requestContext(
    AuthController,
    AuthController.prototype.getCurrentUserRoles,
    'GET /api/v1/auth/roles',
  );
  await expect(gate.admitRestricted(context)).resolves.toBe(true);
  await expect(gate.completeAdmission(context)).resolves.toBeUndefined();
  await expect(
    gate.recheckBeforeFirstByte(context.switchToHttp().getRequest()),
  ).resolves.toBeUndefined();
});
