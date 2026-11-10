import { API_DTO_ERRORS_COLLECTION_MAX } from '../../common/validation/api-dto-errors.constants';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdateSessionSettingsDto } from './auth.dto';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { ApiDtoErrorsFixtureCreateDto } from '../../common/validation/hostile-payload.spec-helper';
import { DomainException } from '../../common/errors/domain.exception';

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

describe('BPB-API-DTO-ERRORS primitive', () => {
  const pipe = new BrightPathValidationPipe();
  const codeFor = async (
    metatype: new () => object,
    body: Record<string, unknown>,
  ): Promise<{ code: string; paths: string[] }> => {
    const failure = await pipe
      .transform(body, { type: 'body', metatype })
      .then(() => undefined)
      .catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(DomainException);
    const domain = failure as DomainException;
    const fields = (domain.details?.fields ?? []) as Array<{ path: string }>;
    return { code: domain.code, paths: fields.map((field) => field.path) };
  };
  const valid = { title: 'Plan', items: [{ name: 'Maths' }] };

  it('BP-BLUEPRINT-0387-AC-001 rejects unknown nested fields, oversized collections, authority fields and invalid cross-field combinations before persistence', async () => {
    await expect(
      pipe.transform(valid, {
        type: 'body',
        metatype: ApiDtoErrorsFixtureCreateDto,
      }),
    ).resolves.toBeInstanceOf(ApiDtoErrorsFixtureCreateDto);

    await expect(
      codeFor(ApiDtoErrorsFixtureCreateDto, {
        ...valid,
        items: [{ name: 'Maths', hidden: 1 }],
      }),
    ).resolves.toEqual({
      code: 'VALIDATION.FIELD.UNKNOWN',
      paths: ['items.0.hidden'],
    });
    await expect(
      codeFor(ApiDtoErrorsFixtureCreateDto, {
        ...valid,
        items: Array.from(
          { length: API_DTO_ERRORS_COLLECTION_MAX + 1 },
          () => ({
            name: 'x',
          }),
        ),
      }),
    ).resolves.toEqual({
      code: 'VALIDATION.COLLECTION.TOO_LARGE',
      paths: ['items'],
    });
    await expect(
      codeFor(UpdateSessionSettingsDto, {
        idle_timeout_minutes: 30,
        tenant_id: 'own-tenant',
        role: 'owner',
        created_by: 'someone',
      }),
    ).resolves.toEqual({
      code: 'VALIDATION.FIELD.AUTHORITY_REJECTED',
      paths: ['tenant_id', 'role', 'created_by'],
    });
    await expect(
      codeFor(ApiDtoErrorsFixtureCreateDto, {
        ...valid,
        starts_on: '2026-03-01',
        ends_on: '2026-02-01',
      }),
    ).resolves.toEqual({
      code: 'VALIDATION.COMBINATION.INVALID',
      paths: ['ends_on'],
    });
  });
});
