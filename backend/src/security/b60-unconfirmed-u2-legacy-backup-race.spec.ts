import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { EncryptionService } from '../common/encryption.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  backupCodeDigest,
  MFA_BACKUP_CODE_KEY_ENV,
} from './mfa-backup-code-digest.helper';
import { SecurityMfaService } from './security-mfa.service';

const USER = 'u2-user';
const CODE = '0123-4567-89AB-CDEF';

async function setup() {
  const row = {
    id: 'u2-code',
    user_id: USER,
    code_hash: backupCodeDigest(USER, CODE),
    is_used: false,
  };
  const matches = (where: {
    id?: string;
    user_id?: string;
    code_hash?: string;
    is_used?: boolean;
  }) =>
    Object.entries(where).every(
      ([key, value]) => row[key as keyof typeof row] === value,
    );
  const codes = {
    // Async calls snapshot before either awaited verifier can update. This is
    // the read-committed interleaving: two reads see the same unused row.
    findFirst: jest.fn(({ where }: { where: Prisma.backup_codesWhereInput }) =>
      Promise.resolve(
        matches(where as Partial<typeof row>) ? { ...row } : null,
      ),
    ),
    update: jest.fn(({ where }: { where: Partial<typeof row> }) => {
      if (!matches(where)) throw new Error('Conditional update lost the race');
      row.is_used = true;
      return Promise.resolve({ ...row });
    }),
    updateMany: jest.fn(({ where }: { where: Partial<typeof row> }) => {
      if (!matches(where)) return Promise.resolve({ count: 0 });
      row.is_used = true;
      return Promise.resolve({ count: 1 });
    }),
  };
  const module = await Test.createTestingModule({
    providers: [
      SecurityMfaService,
      { provide: PrismaService, useValue: { backup_codes: codes } },
      { provide: EncryptionService, useValue: {} },
    ],
  }).compile();
  return { service: module.get(SecurityMfaService), codes, module };
}

// This confirms the legacy method's race, NOT an HTTP authentication bypass.
// Current 2fa uses SecurityMfaBackupCodesService, not this verifier.
describe('U2 legacy backup_codes consume is single-use under concurrency', () => {
  beforeEach(() => {
    jest.replaceProperty(process, 'env', {
      [MFA_BACKUP_CODE_KEY_ENV]:
        'synthetic-u2-backup-key-at-least-32-characters',
    });
  });
  afterEach(() => jest.restoreAllMocks());

  it('U2 accepts at most one of two concurrent uses of the same code', async () => {
    const { service, codes, module } = await setup();
    try {
      const results = await Promise.all([
        service.verifyBackupCode(USER, CODE),
        service.verifyBackupCode(USER, CODE),
      ]);
      expect(codes.findFirst).toHaveBeenCalledTimes(2);
      expect(results.filter(Boolean)).toHaveLength(1);
    } finally {
      await module.close();
    }
  });

  it('control: sequential reuse and a wrong code are refused', async () => {
    const { service, module } = await setup();
    try {
      await expect(service.verifyBackupCode(USER, 'wrong-code')).resolves.toBe(
        false,
      );
      await expect(service.verifyBackupCode(USER, CODE)).resolves.toBe(true);
      await expect(service.verifyBackupCode(USER, CODE)).resolves.toBe(false);
    } finally {
      await module.close();
    }
  });
});
