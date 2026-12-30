import { ForbiddenException } from '@nestjs/common';
import { UsersAccessibilityPreferencesService } from './users-accessibility-preferences.service';

describe('UsersAccessibilityPreferencesService', () => {
  let service: UsersAccessibilityPreferencesService;
  let prisma: {
    user_accessibility_preferences: {
      findUnique: jest.Mock;
      upsert: jest.Mock;
    };
  };

  beforeEach(() => {
    prisma = {
      user_accessibility_preferences: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
      },
    };
    service = new UsersAccessibilityPreferencesService(prisma as never);
  });

  it('get returns all-false defaults when no row exists', async () => {
    prisma.user_accessibility_preferences.findUnique.mockResolvedValue(null);
    expect(await service.get('u-1')).toEqual({
      high_contrast: false,
      reduce_motion: false,
      large_text: false,
      screen_reader_optimized: false,
    });
  });

  it('get maps font_size==="large" to large_text=true', async () => {
    prisma.user_accessibility_preferences.findUnique.mockResolvedValue({
      high_contrast: true,
      reduce_motion: false,
      screen_reader_optimized: true,
      font_size: 'large',
    });
    const res = await service.get('u-1');
    expect(res.large_text).toBe(true);
    expect(res.high_contrast).toBe(true);
    expect(res.screen_reader_optimized).toBe(true);
  });

  it('get throws without a user context', async () => {
    await expect(service.get('')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('update upserts keyed on user_id and maps large_text→font_size', async () => {
    prisma.user_accessibility_preferences.upsert.mockImplementation(
      ({ create }: { create: Record<string, unknown> }) =>
        Promise.resolve(create),
    );
    const res = await service.update('u-1', {
      high_contrast: true,
      large_text: true,
    });
    const call = prisma.user_accessibility_preferences.upsert.mock.calls[0][0];
    expect(call.where).toEqual({ user_id: 'u-1' });
    expect(call.create.font_size).toBe('large');
    expect(call.update.font_size).toBe('large');
    expect(call.update.high_contrast).toBe(true);
    expect(res.large_text).toBe(true);
  });

  it('update leaves font_size untouched when large_text is omitted', async () => {
    prisma.user_accessibility_preferences.upsert.mockResolvedValue({
      font_size: 'medium',
    });
    await service.update('u-1', { reduce_motion: true });
    const call = prisma.user_accessibility_preferences.upsert.mock.calls[0][0];
    expect(call.update.font_size).toBeUndefined();
    expect(call.update.reduce_motion).toBe(true);
  });

  it('update creates an absent flag as false, never null (defaulting the controller delegates here)', async () => {
    prisma.user_accessibility_preferences.upsert.mockImplementation(
      ({ create }: { create: Record<string, unknown> }) =>
        Promise.resolve(create),
    );
    const res = await service.update('u-1', {});
    const call = prisma.user_accessibility_preferences.upsert.mock.calls[0][0];
    expect(call.create).toEqual({
      user_id: 'u-1',
      high_contrast: false,
      reduce_motion: false,
      screen_reader_optimized: false,
      font_size: 'medium',
    });
    expect(call.update).not.toHaveProperty('high_contrast');
    expect(res.high_contrast).toBe(false);
  });

  it('update refuses an empty user id before any write', async () => {
    await expect(service.update('', {})).rejects.toThrow(
      'User context required',
    );
    expect(prisma.user_accessibility_preferences.upsert).not.toHaveBeenCalled();
  });
});
