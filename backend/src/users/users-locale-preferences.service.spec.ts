import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { UsersLocalePreferencesService } from './users-locale-preferences.service';
import { PrismaService } from '../prisma/prisma.service';

describe('UsersLocalePreferencesService', () => {
  let service: UsersLocalePreferencesService;

  const mockPrisma = {
    user_locale_preferences: { findUnique: jest.fn(), upsert: jest.fn() },
    profiles: { findUnique: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersLocalePreferencesService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UsersLocalePreferencesService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('get', () => {
    it('returns the stored row mapped to portal shape', async () => {
      mockPrisma.user_locale_preferences.findUnique.mockResolvedValue({
        locale_code: 'fr',
        timezone: 'Africa/Lagos',
        date_format: 'YYYY-MM-DD',
        time_format: '12h',
      });
      const out = await service.get('user-1', 'user-1');
      expect(out).toEqual({
        locale: 'fr',
        timezone: 'Africa/Lagos',
        date_format: 'YYYY-MM-DD',
        time_format: '12h',
      });
    });

    it('falls back to defaults when no row exists', async () => {
      mockPrisma.user_locale_preferences.findUnique.mockResolvedValue(null);
      const out = await service.get('user-1', 'user-1');
      expect(out.locale).toBe('en');
      expect(out.timezone).toBe('Africa/Nairobi');
    });

    it('forbids reading another user preference', async () => {
      await expect(service.get('user-1', 'user-2')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });
  });

  describe('update', () => {
    it('maps locale -> locale_code and upserts only provided fields', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ id: 'user-1' });
      mockPrisma.user_locale_preferences.upsert.mockResolvedValue({
        locale_code: 'sw',
        timezone: 'Africa/Nairobi',
        date_format: 'DD/MM/YYYY',
        time_format: '24h',
      });

      const out = await service.update('user-1', 'user-1', { locale: 'sw' });

      const arg = mockPrisma.user_locale_preferences.upsert.mock.calls[0][0];
      expect(arg.where).toEqual({ user_id: 'user-1' });
      expect(arg.update.locale_code).toBe('sw');
      expect(arg.update.timezone).toBeUndefined();
      expect(out.locale).toBe('sw');
    });

    it('rejects updating another user preference', async () => {
      await expect(
        service.update('user-1', 'user-2', { locale: 'fr' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('404s when the user profile does not exist', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);
      await expect(
        service.update('user-1', 'user-1', { locale: 'fr' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
