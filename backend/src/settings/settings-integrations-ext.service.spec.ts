import { Test, TestingModule } from '@nestjs/testing';
import { SettingsIntegrationsExtService } from './settings-integrations-ext.service';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';

describe('SettingsIntegrationsExtService', () => {
  let service: SettingsIntegrationsExtService;

  const prisma = {
    profiles: { findUnique: jest.fn() },
    country_presets: { findUnique: jest.fn() },
    integration_settings: {
      findFirst: jest.fn(),
      create: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
    },
  };

  // encrypt wraps as ENC(...); decrypt unwraps, throwing on anything else so the
  // decodeConfig catch branch is exercised by a non-ENC ciphertext.
  const encryption = {
    encrypt: jest.fn((s: string) => `ENC(${s})`),
    decrypt: jest.fn((s: string) => {
      if (s.startsWith('ENC(')) return s.slice(4, -1);
      throw new Error('bad ciphertext');
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SettingsIntegrationsExtService,
        { provide: PrismaService, useValue: prisma },
        { provide: EncryptionService, useValue: encryption },
      ],
    }).compile();
    service = module.get(SettingsIntegrationsExtService);
  });

  afterEach(() => jest.clearAllMocks());

  const withTenant = () =>
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
  const noTenant = () => prisma.profiles.findUnique.mockResolvedValue(null);

  describe('findCountryById', () => {
    it('returns null when the country is unknown', async () => {
      prisma.country_presets.findUnique.mockResolvedValue(null);
      expect(await service.findCountryById('ZZ')).toBeNull();
    });

    it('maps the preset and defaults a null grading_system to {}', async () => {
      prisma.country_presets.findUnique.mockResolvedValue({
        id: 'KE',
        name: 'Kenya',
        currency: 'KES',
        timezone: 'Africa/Nairobi',
        education_system: '8-4-4',
        academic_year_start: 1,
        academic_year_end: 12,
        grading_system: null,
      });
      const out = await service.findCountryById('KE');
      expect(out).toEqual({
        id: 'KE',
        name: 'Kenya',
        currency: 'KES',
        grading_system: {},
        academic_structure: {
          education_system: '8-4-4',
          academic_year_start: 1,
          academic_year_end: 12,
          timezone: 'Africa/Nairobi',
        },
      });
    });

    it('keeps a populated grading_system', async () => {
      prisma.country_presets.findUnique.mockResolvedValue({
        id: 'NG',
        name: 'Nigeria',
        currency: 'NGN',
        timezone: 'Africa/Lagos',
        education_system: null,
        academic_year_start: null,
        academic_year_end: null,
        grading_system: { scale: 'A-F' },
      });
      const out = await service.findCountryById('NG');
      expect(out?.grading_system).toEqual({ scale: 'A-F' });
      expect(out?.academic_structure.education_system).toBeNull();
    });
  });

  describe('roleDescriptions', () => {
    it('returns sorted role reference rows from the source of truth', () => {
      const rows = service.roleDescriptions();
      expect(rows.length).toBeGreaterThan(10);
      expect(rows[0].hierarchy_level).toBeLessThanOrEqual(
        rows[1].hierarchy_level,
      );
      const owner = rows.find((r) => r.role_key === 'owner');
      expect(owner).toMatchObject({ role_name: 'Owner' });
      expect(owner?.permissions.length).toBeGreaterThan(0);
    });
  });

  describe('email settings — empty-state', () => {
    it('findEmailSettings returns null with no tenant', async () => {
      noTenant();
      expect(await service.findEmailSettings('u1')).toBeNull();
    });

    it('upsertEmailSettings returns null with no tenant', async () => {
      noTenant();
      expect(
        await service.upsertEmailSettings('u1', { provider: 'smtp' }),
      ).toBeNull();
    });

    it('findEmailSettings returns null when no row exists', async () => {
      withTenant();
      prisma.integration_settings.findFirst.mockResolvedValue(null);
      expect(await service.findEmailSettings('u1')).toBeNull();
    });
  });

  describe('findEmailSettings mapping', () => {
    it('strips smtp_password, flags is_configured, scopes by tenant', async () => {
      withTenant();
      prisma.integration_settings.findFirst.mockResolvedValue({
        id: 'e1',
        provider: 'smtp',
        is_active: true,
        config_encrypted: 'ENC({"smtp_host":"mail","smtp_password":"secret"})',
        created_at: null,
        updated_at: null,
      });
      const out: any = await service.findEmailSettings('u1');
      expect(prisma.integration_settings.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 't-1', integration_type: 'email' },
        }),
      );
      expect(out.smtp_host).toBe('mail');
      expect(out.smtp_password).toBeUndefined();
      expect(out.is_configured).toBe(true);
      expect(out.is_enabled).toBe(true);
    });

    // R78: see the helper spec — an undecryptable stored blob must surface as an
    // infrastructure error, not as an empty config the next save would flush over
    // the live SMTP password.
    it('R78: FAILS LOUDLY on undecryptable config (never reports it as unconfigured)', async () => {
      withTenant();
      prisma.integration_settings.findFirst.mockResolvedValue({
        id: 'e1',
        provider: 'smtp',
        is_active: null,
        config_encrypted: 'garbage',
        created_at: null,
        updated_at: null,
      });
      await expect(service.findEmailSettings('u1')).rejects.toThrow(
        /could not be decrypted/i,
      );
    });
  });

  describe('upsertEmailSettings', () => {
    it('creates a new row when none exists', async () => {
      withTenant();
      prisma.integration_settings.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          id: 'e1',
          provider: 'smtp',
          is_active: true,
          config_encrypted: 'ENC({"smtp_host":"h"})',
          created_at: null,
          updated_at: null,
        });
      await service.upsertEmailSettings('u1', {
        provider: 'smtp',
        smtp_host: 'h',
        is_enabled: true,
      });
      expect(prisma.integration_settings.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: 't-1',
            integration_type: 'email',
            provider: 'smtp',
            is_active: true,
          }),
        }),
      );
    });

    it('updates and preserves the stored password when re-saved blank', async () => {
      withTenant();
      prisma.integration_settings.findFirst
        .mockResolvedValueOnce({
          id: 'e1',
          provider: 'smtp',
          is_active: false,
          config_encrypted: 'ENC({"smtp_host":"old","smtp_password":"keepme"})',
          created_at: null,
          updated_at: null,
        })
        .mockResolvedValueOnce({
          id: 'e1',
          provider: 'smtp',
          is_active: true,
          config_encrypted: 'ENC({"smtp_host":"new","smtp_password":"keepme"})',
          created_at: null,
          updated_at: null,
        });
      await service.upsertEmailSettings('u1', {
        provider: 'smtp',
        smtp_host: 'new',
        is_enabled: true,
      });
      const persisted = encryption.encrypt.mock.calls[0][0];
      expect(persisted).toContain('"smtp_password":"keepme"');
      expect(persisted).toContain('"smtp_host":"new"');
      expect(prisma.integration_settings.update).toHaveBeenCalled();
    });
  });

  describe('testEmailConnection', () => {
    it.each([
      [{}, 'SMTP host'],
      [{ smtp_host: 'h' }, 'SMTP port'],
      [{ smtp_host: 'h', smtp_port: 587 }, 'SMTP username'],
      [{ smtp_host: 'h', smtp_port: 587, smtp_username: 'u' }, 'SMTP password'],
      [
        {
          smtp_host: 'h',
          smtp_port: 587,
          smtp_username: 'u',
          smtp_password: 'p',
        },
        'from-email',
      ],
    ])('fails when a required field is missing (%#)', (dto, needle) => {
      const res = service.testEmailConnection(dto as any);
      expect(res.success).toBe(false);
      expect(res.message).toContain(needle);
    });

    it('passes a complete configuration', () => {
      const res = service.testEmailConnection({
        smtp_host: 'h',
        smtp_port: 587,
        smtp_username: 'u',
        smtp_password: 'p',
        from_email: 'a@b.co',
      });
      expect(res.success).toBe(true);
      expect(res.message).toMatch(/valid/i);
    });
  });

  describe('sso settings', () => {
    it('findSsoSettings returns null with no tenant', async () => {
      noTenant();
      expect(await service.findSsoSettings('u1')).toBeNull();
    });

    it('upsertSsoSettings returns null with no tenant', async () => {
      noTenant();
      expect(
        await service.upsertSsoSettings('u1', { provider_type: 'oauth' }),
      ).toBeNull();
    });

    it('findSsoSettings returns null when no row exists', async () => {
      withTenant();
      prisma.integration_settings.findFirst.mockResolvedValue(null);
      expect(await service.findSsoSettings('u1')).toBeNull();
    });

    it('exposes provider_type, strips client_secret', async () => {
      withTenant();
      prisma.integration_settings.findFirst.mockResolvedValue({
        id: 's1',
        provider: 'oauth',
        is_active: true,
        config_encrypted:
          'ENC({"provider":"google","client_id":"cid","client_secret":"shh"})',
        created_at: null,
        updated_at: null,
      });
      const out: any = await service.findSsoSettings('u1');
      expect(out.provider_type).toBe('oauth');
      expect(out.provider).toBe('google');
      expect(out.client_id).toBe('cid');
      expect(out.client_secret).toBeUndefined();
      expect(out.is_configured).toBe(true);
    });

    it('creates an SSO row storing provider_type in the provider column', async () => {
      withTenant();
      prisma.integration_settings.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          id: 's1',
          provider: 'saml',
          is_active: false,
          config_encrypted: 'ENC({})',
          created_at: null,
          updated_at: null,
        });
      await service.upsertSsoSettings('u1', {
        provider_type: 'saml',
        entity_id: 'ent',
      });
      expect(prisma.integration_settings.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            integration_type: 'sso',
            provider: 'saml',
            is_active: false,
          }),
        }),
      );
    });

    it('updates an existing SSO row', async () => {
      withTenant();
      prisma.integration_settings.findFirst
        .mockResolvedValueOnce({
          id: 's1',
          provider: 'oauth',
          is_active: true,
          config_encrypted: 'ENC({"client_secret":"old"})',
          created_at: null,
          updated_at: null,
        })
        .mockResolvedValueOnce({
          id: 's1',
          provider: 'oauth',
          is_active: true,
          config_encrypted: 'ENC({"client_secret":"old","client_id":"new"})',
          created_at: null,
          updated_at: null,
        });
      await service.upsertSsoSettings('u1', {
        provider_type: 'oauth',
        client_id: 'new',
        is_enabled: true,
      });
      const persisted = encryption.encrypt.mock.calls[0][0];
      expect(persisted).toContain('"client_secret":"old"');
      expect(prisma.integration_settings.update).toHaveBeenCalled();
    });
  });
});
