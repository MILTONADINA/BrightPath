import {
  InternalServerErrorException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthIdentityController } from './auth-identity.controller';
import {
  findIdentityByUsername,
  setIdentityUsername,
} from './auth-identity.helpers';

jest.mock('./auth-identity.helpers', () => ({
  ...jest.requireActual<typeof import('./auth-identity.helpers')>(
    './auth-identity.helpers',
  ),
  setIdentityUsername: jest.fn(),
}));

// auth-11: a username that collides with the tenant's username index is a 409,
// not a 500. The raw write surfaces the SQLSTATE 23505 inside Prisma P2010.
function rawUniqueViolation(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('Raw query failed', {
    code: 'P2010',
    clientVersion: '6.0.0',
    meta: { code: '23505' },
  });
}

describe('AuthIdentityController.setUsername (auth-11)', () => {
  const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } };

  beforeEach(() => {
    jest.mocked(setIdentityUsername).mockReset();
  });

  it('maps a tenant username unique violation to 409 Conflict', async () => {
    jest
      .mocked(setIdentityUsername)
      .mockRejectedValueOnce(rawUniqueViolation());
    const controller = new AuthIdentityController({});

    await expect(
      controller.setUsername(req, { username: 'Amina' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('still maps an unrelated write failure to 500 (positive control)', async () => {
    jest
      .mocked(setIdentityUsername)
      .mockRejectedValueOnce(new Error('connection reset'));
    const controller = new AuthIdentityController({});

    await expect(
      controller.setUsername(req, { username: 'Amina' }),
    ).rejects.toBeInstanceOf(InternalServerErrorException);
  });
});

// auth-14: the own-identity lookup must match the canonical (lower-case)
// username, the same column the uniqueness check and username/exists use.
describe('findIdentityByUsername canonical match (auth-14)', () => {
  it('binds the lower-cased username and matches canonical_username', async () => {
    const queryRaw = jest.fn(
      async (_strings: TemplateStringsArray, ..._values: unknown[]) =>
        [] as unknown[],
    );
    const prisma = { $queryRaw: queryRaw };

    const identity = await findIdentityByUsername(
      prisma,
      'tenant-1',
      'user-1',
      'Amina',
    );

    expect(identity).toBeNull();
    const [strings, ...values] = queryRaw.mock.calls[0];
    expect(strings.join('?')).toContain('canonical_username');
    expect(values).toContain('amina');
    expect(values).not.toContain('Amina');
  });
});
