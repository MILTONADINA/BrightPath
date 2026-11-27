import { ForbiddenException } from '@nestjs/common';
import { UsersLocalePreferencesService } from './users-locale-preferences.service';

function setup(
  upserted: Record<string, unknown> = {
    locale_code: 'en',
    timezone: null,
    date_format: null,
    time_format: null,
  },
) {
  const prisma = {
    user_locale_preferences: {
      findUnique: jest.fn(),
      upsert: jest.fn().mockResolvedValue(upserted),
    },
    profiles: { findUnique: jest.fn().mockResolvedValue({ id: 'u1' }) },
  };
  return { prisma, svc: new UsersLocalePreferencesService(prisma as never) };
}

describe('UsersLocalePreferencesService field handling', () => {
  it('refuses a caller with no identity before touching the database', async () => {
    const { prisma, svc } = setup();
    await expect(svc.get('', 'u1')).rejects.toThrow('User context required');
    await expect(svc.update('', 'u1', {} as never)).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.user_locale_preferences.findUnique).not.toHaveBeenCalled();
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });

  it('writes only the supplied display fields on update, mapping locale to locale_code', async () => {
    const { prisma, svc } = setup();
    await svc.update('u1', 'u1', {
      timezone: 'Africa/Lagos',
      date_format: 'YYYY-MM-DD',
      time_format: '12h',
    } as never);
    const call = prisma.user_locale_preferences.upsert.mock.calls[0][0];
    expect(call.where).toEqual({ user_id: 'u1' });
    expect(call.update).toMatchObject({
      timezone: 'Africa/Lagos',
      date_format: 'YYYY-MM-DD',
      time_format: '12h',
    });
    expect(call.update).not.toHaveProperty('locale_code');
    expect(call.create).toMatchObject({
      user_id: 'u1',
      locale_code: 'en',
      timezone: 'Africa/Lagos',
      date_format: 'YYYY-MM-DD',
      time_format: '12h',
    });
  });

  it('a first-time update with nothing supplied creates the row with the platform defaults', async () => {
    const { prisma, svc } = setup();
    await expect(svc.update('u1', 'u1', {} as never)).resolves.toEqual({
      locale: 'en',
      timezone: 'Africa/Nairobi',
      date_format: 'DD/MM/YYYY',
      time_format: '24h',
    });
    expect(
      prisma.user_locale_preferences.upsert.mock.calls[0][0].create,
    ).toMatchObject({
      timezone: 'Africa/Nairobi',
      date_format: 'DD/MM/YYYY',
      time_format: '24h',
    });
  });
});
