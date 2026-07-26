import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { IntegrationsCredentialsService } from './integrations-credentials.service';

describe('IntegrationsCredentialsService', () => {
  // The raw ENCRYPTION_KEY env value. It is NEVER used verbatim as the AES key:
  // the service derives a 32-byte (256-bit) key from it via PBKDF2.
  const exact32 = 'abcdefghijklmnopqrstuvwxyz012345';

  let service: IntegrationsCredentialsService;

  const mockPrismaService = {
    integration_settings: {
      upsert: jest.fn(),
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IntegrationsCredentialsService,
        { provide: PrismaService, useValue: mockPrismaService },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) =>
              key === 'ENCRYPTION_KEY' ? exact32 : null,
            ),
          },
        },
      ],
    }).compile();

    service = module.get<IntegrationsCredentialsService>(
      IntegrationsCredentialsService,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('key derivation (full 256-bit entropy)', () => {
    it('derives a 32-byte Buffer key via PBKDF2 (not a hex substring)', () => {
      expect(Buffer.isBuffer(service.encryptionKey)).toBe(true);
      expect(service.encryptionKey).toHaveLength(32);
      // It must be the PBKDF2 derivation, NOT the raw env value verbatim and
      // NOT the old SHA-256-hex-substring (~128-bit) key.
      const expected = crypto.pbkdf2Sync(
        exact32,
        'brightpath-aes256-salt',
        100000,
        32,
        'sha256',
      );
      expect(service.encryptionKey.equals(expected)).toBe(true);
      expect(service.encryptionKey.toString('utf8')).not.toBe(exact32);
    });
  });

  describe('encrypt (AES-256-GCM)', () => {
    it('produces an authenticated iv:authTag:ciphertext payload', () => {
      const out = service.encrypt('hello');
      const parts = out.split(':');

      // Three hex segments: 16-byte IV, 16-byte auth tag, ciphertext.
      expect(parts).toHaveLength(3);
      expect(Buffer.from(parts[0], 'hex')).toHaveLength(16);
      expect(Buffer.from(parts[1], 'hex')).toHaveLength(16);
      expect(parts[2].length).toBeGreaterThan(0);
    });

    it('uses a fresh random IV per call (no deterministic output)', () => {
      const a = service.encrypt('same-plaintext');
      const b = service.encrypt('same-plaintext');
      expect(a).not.toBe(b);
    });

    it('round-trips through decrypt', () => {
      const secret = JSON.stringify({ apiKey: 'k-123', secret: 's-456' });
      expect(service.decrypt(service.encrypt(secret))).toBe(secret);
    });
  });

  describe('decrypt integrity (GCM auth tag)', () => {
    it('rejects ciphertext whose body was tampered with', () => {
      const [iv, authTag, ciphertext] = service.encrypt('topsecret').split(':');
      // Flip the final hex nibble of the ciphertext.
      const lastChar = ciphertext.slice(-1);
      const flipped = lastChar === 'a' ? 'b' : 'a';
      const tampered = `${iv}:${authTag}:${ciphertext.slice(0, -1)}${flipped}`;

      expect(() => service.decrypt(tampered)).toThrow();
    });

    it('rejects ciphertext whose auth tag was tampered with', () => {
      const [iv, authTag, ciphertext] = service.encrypt('topsecret').split(':');
      const lastChar = authTag.slice(-1);
      const flipped = lastChar === 'a' ? 'b' : 'a';
      const tampered = `${iv}:${authTag.slice(0, -1)}${flipped}:${ciphertext}`;

      expect(() => service.decrypt(tampered)).toThrow();
    });

    it('throws BadRequestException for an empty IV segment', () => {
      expect(() => service.decrypt(':deadbeef')).toThrow(BadRequestException);
    });
  });

  describe('decrypt legacy AES-256-CBC fallback', () => {
    // The pre-upgrade KEY: a 32-char ASCII-hex substring of SHA-256(env) — the
    // weak ~128-bit derivation, NOT the PBKDF2 key. Real legacy config_encrypted
    // rows were sealed under THIS key, so decrypt()'s CBC branch must use it.
    const legacyKey = Buffer.from(
      crypto
        .createHash('sha256')
        .update(exact32)
        .digest('hex')
        .substring(0, 32),
    );

    // Encrypt a value exactly the way the pre-upgrade code did (CBC + legacyKey)
    // so we can prove existing config_encrypted rows still read after the GCM
    // switch and re-derived PBKDF2 key.
    function legacyCbcEncrypt(text: string): string {
      const iv = crypto.randomBytes(16);
      const cipher = crypto.createCipheriv('aes-256-cbc', legacyKey, iv);
      const encrypted = Buffer.concat([cipher.update(text), cipher.final()]);
      return `${iv.toString('hex')}:${encrypted.toString('hex')}`;
    }

    it('decrypts two-segment legacy CBC payloads under the old hex-substring key', () => {
      const legacy = legacyCbcEncrypt('legacy-secret');
      expect(legacy.split(':')).toHaveLength(2);
      expect(service.decrypt(legacy)).toBe('legacy-secret');
    });

    it('does NOT decrypt a legacy CBC row sealed under the new PBKDF2 key (proves key separation)', () => {
      // A CBC payload made with the PBKDF2 key is not a real legacy row; it must
      // fail under the legacyKey path, locking the rotation against regressions.
      const iv = crypto.randomBytes(16);
      const cipher = crypto.createCipheriv(
        'aes-256-cbc',
        Buffer.from(service.encryptionKey),
        iv,
      );
      const encrypted = Buffer.concat([
        cipher.update('mismatch'),
        cipher.final(),
      ]);
      const payload = `${iv.toString('hex')}:${encrypted.toString('hex')}`;
      let decryptedToExpected = false;
      try {
        decryptedToExpected = service.decrypt(payload) === 'mismatch';
      } catch {
        decryptedToExpected = false;
      }
      expect(decryptedToExpected).toBe(false);
    });
  });

  describe('saveCredentials', () => {
    it('encrypts and upserts credentials scoped by tenant', async () => {
      mockPrismaService.integration_settings.upsert.mockResolvedValue({
        id: 'is-1',
      });

      const result = await service.saveCredentials('t1', 'mpesa', 'safaricom', {
        consumerKey: 'ck-123',
      });

      expect(result).toEqual({ id: 'is-1' });
      const arg =
        mockPrismaService.integration_settings.upsert.mock.calls[0][0];
      expect(arg.where.tenant_id_integration_type_provider.tenant_id).toBe(
        't1',
      );
      // Stored payload is GCM (three segments).
      expect((arg.create.config_encrypted as string).split(':')).toHaveLength(
        3,
      );
    });
  });

  describe('getCredentials', () => {
    it('decrypts a stored GCM payload', async () => {
      const encrypted = service.encrypt(JSON.stringify({ apiKey: 'key-123' }));
      mockPrismaService.integration_settings.findUnique.mockResolvedValue({
        config_encrypted: encrypted,
      });

      const result = await service.getCredentials('t1', 'sms', 'at');
      expect(result).toEqual({ apiKey: 'key-123' });
    });

    it('returns null when no settings found', async () => {
      mockPrismaService.integration_settings.findUnique.mockResolvedValue(null);
      expect(await service.getCredentials('t1', 'sms', 'at')).toBeNull();
    });

    it('returns null when config_encrypted is null', async () => {
      mockPrismaService.integration_settings.findUnique.mockResolvedValue({
        config_encrypted: null,
      });
      expect(await service.getCredentials('t1', 'sms', 'at')).toBeNull();
    });

    it('returns null when decryption fails (tampered/invalid data)', async () => {
      mockPrismaService.integration_settings.findUnique.mockResolvedValue({
        config_encrypted: 'invalid:data',
      });
      expect(await service.getCredentials('t1', 'sms', 'at')).toBeNull();
    });
  });

  // CHARACTERIZATION tests, not guards: Node 24 already refuses every
  // truncated GCM tag, so these pass with or without the explicit length check
  // in the service (confirmed by mutation). They are kept because they pin the
  // property the code depends on — if a future runtime or algorithm change
  // started accepting short tags, these would catch it.
  describe('GCM authentication tag length', () => {
    it('refuses a truncated auth tag instead of accepting it', () => {
      const plaintext = 'super-secret-api-key';
      const encrypted = service.encrypt(plaintext);
      const [iv, tag, ct] = encrypted.split(':');
      expect(Buffer.from(tag, 'hex')).toHaveLength(16);

      const truncated = [iv, tag.slice(0, 8), ct].join(':'); // 4-byte tag
      expect(() => service.decrypt(truncated)).toThrow();
    });

    it('still round-trips a correctly tagged value', () => {
      const plaintext = 'super-secret-api-key';
      expect(service.decrypt(service.encrypt(plaintext))).toBe(plaintext);
    });
  });
});
