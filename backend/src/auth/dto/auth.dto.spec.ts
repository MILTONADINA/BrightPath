import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdateSessionSettingsDto } from './auth.dto';

/**
 * Regression guard: the portal SecuritySettingsTab persists idle_timeout_minutes
 * / absolute_timeout_hours / remember_me_days / require_2fa_after_days, but the
 * DTO did not whitelist them. With the global forbidNonWhitelisted pipe that
 * 400'd the whole PATCH, so the idle timeout never persisted. These fields must
 * now validate within the slider bounds the portal renders.
 */
describe('UpdateSessionSettingsDto session-timeout fields', () => {
  async function errorsFor(payload: Record<string, unknown>) {
    const dto = plainToInstance(UpdateSessionSettingsDto, payload);
    return validate(dto, { whitelist: true, forbidNonWhitelisted: true });
  }

  it('accepts the portal SessionSettings shape', async () => {
    const errors = await errorsFor({
      idle_timeout_minutes: 30,
      absolute_timeout_hours: 24,
      remember_me_days: 30,
      max_concurrent_sessions: 5,
      require_2fa_after_days: 7,
    });
    expect(errors).toHaveLength(0);
  });

  it('rejects idle_timeout_minutes below 5', async () => {
    const errors = await errorsFor({ idle_timeout_minutes: 4 });
    expect(errors.some((e) => e.property === 'idle_timeout_minutes')).toBe(
      true,
    );
  });

  it('rejects idle_timeout_minutes above 120', async () => {
    const errors = await errorsFor({ idle_timeout_minutes: 121 });
    expect(errors.some((e) => e.property === 'idle_timeout_minutes')).toBe(
      true,
    );
  });

  it('rejects absolute_timeout_hours above 168', async () => {
    const errors = await errorsFor({ absolute_timeout_hours: 169 });
    expect(errors.some((e) => e.property === 'absolute_timeout_hours')).toBe(
      true,
    );
  });

  it('rejects remember_me_days above 90', async () => {
    const errors = await errorsFor({ remember_me_days: 91 });
    expect(errors.some((e) => e.property === 'remember_me_days')).toBe(true);
  });

  it('rejects a non-integer idle_timeout_minutes', async () => {
    const errors = await errorsFor({ idle_timeout_minutes: 30.5 });
    expect(errors.some((e) => e.property === 'idle_timeout_minutes')).toBe(
      true,
    );
  });

  it('still rejects a truly unknown field (forbidNonWhitelisted)', async () => {
    const errors = await errorsFor({ totally_bogus_field: 1 });
    expect(errors.length).toBeGreaterThan(0);
  });
});
