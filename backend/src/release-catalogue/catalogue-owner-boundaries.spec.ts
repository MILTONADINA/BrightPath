import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from '../users/dto/update-profile.dto';
import { UsersProfileService } from '../users/users-profile.service';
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

it('records why GET profile cannot truthfully be added as an effect-free read', async () => {
  const prisma = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue(null),
      upsert: jest.fn().mockResolvedValue({ id: 'user-1' }),
    },
    // Making a lost profile again first ends the account's operator grants
    // (INV-AUTHZ-355): a write, so this read is all the less effect free.
    $queryRaw: jest.fn().mockResolvedValue([]),
    $transaction: jest.fn((work: (tx: unknown) => unknown) => work(prisma)),
    auth_users: {
      findUnique: jest.fn().mockResolvedValue({
        email: 'a@example.test',
        raw_user_meta_data: { full_name: 'Ada' },
      }),
    },
  };
  const module = await Test.createTestingModule({
    providers: [
      UsersProfileService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();

  await module.get(UsersProfileService).getProfile('user-1');

  // The profile lock, then the appended revocations.
  expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
  expect(prisma.profiles.upsert).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { id: 'user-1' },
      create: expect.objectContaining({ id: 'user-1', full_name: 'Ada' }),
    }),
  );
});

it('records that profile update is an account/contact mutation, not a shell read', async () => {
  const refused = async (body: object) =>
    (
      await validate(plainToInstance(UpdateProfileDto, body), {
        whitelist: true,
        forbidNonWhitelisted: true,
      })
    ).map((error) => error.property);

  await expect(
    refused({
      full_name: 'Ada Lovelace',
      phone: '+254712345678',
      avatar_url: 'https://example.com/a.png',
      gender: 'female',
    }),
  ).resolves.toEqual([]);
  await expect(refused({ intent_id: 'intent-1' })).resolves.toEqual([
    'intent_id',
  ]);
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
