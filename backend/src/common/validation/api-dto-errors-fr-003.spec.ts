import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { resolve } from 'path';
import {
  PaginationQueryDto,
  PAGINATION_CURSOR_MAX_LENGTH,
} from '../dto/pagination.dto';
import { EndImpersonationDto } from '../../auth/dto/impersonation-end.dto';
import { scanDtoProperties, unboundedKinds } from '../testing/dto-scan';

/**
 * Feature 53 FR-003 in the auth and common write set: the strings that were
 * unbounded (EndImpersonationDto.notes, PaginationQueryDto.after/before) now
 * declare a maximum. An over-limit value is REJECTED and an accepted value is
 * kept byte-for-byte (never truncated, never normalised).
 */
async function failures<T extends object>(
  cls: new () => T,
  body: Record<string, unknown>,
) {
  const instance = plainToInstance(cls, body);
  const errors = await validate(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return { instance, errors };
}

describe('FR-003 auth and common DTO strings are bounded', () => {
  it('BP-BLUEPRINT-0387-001 FR-003 pins the cursor bound to the literal 2048', () => {
    // A literal, not the constant: editing the constant alone must fail here.
    expect(PAGINATION_CURSOR_MAX_LENGTH).toBe(2048);
  });

  it('BP-BLUEPRINT-0387-001 FR-003 accepts a pagination cursor at exactly its maximum, unchanged', async () => {
    const cursor = 'a'.repeat(PAGINATION_CURSOR_MAX_LENGTH);
    const { instance, errors } = await failures(PaginationQueryDto, {
      after: cursor,
    });
    expect(errors).toEqual([]);
    expect(instance.after).toBe(cursor);
  });

  it.each(['after', 'before'])(
    'FR-003 rejects a %s cursor one code unit above the maximum',
    async (field) => {
      const { instance, errors } = await failures(PaginationQueryDto, {
        [field]: 'a'.repeat(PAGINATION_CURSOR_MAX_LENGTH + 1),
      });
      expect(errors.map((error) => error.property)).toEqual([field]);
      expect(Object.keys(errors[0].constraints ?? {})).toContain('maxLength');
      // Rejected, never truncated in place.
      expect(
        (instance as unknown as Record<string, string>)[field],
      ).toHaveLength(PAGINATION_CURSOR_MAX_LENGTH + 1);
    },
  );

  it('BP-BLUEPRINT-0387-001 FR-003 bounds the impersonation end note and preserves multi-byte text', async () => {
    const note = 'Kwa heri — مرحبا — 你好'.padEnd(2000, 'é');
    // feature 82 FR-011: the end request also carries its client intent id.
    const intent_id = '9b2f4c1e-7a3d-4e8b-9c6f-1d2e3f4a5b6c';
    const ok = await failures(EndImpersonationDto, { notes: note, intent_id });
    expect(ok.errors).toEqual([]);
    expect(ok.instance.notes).toBe(note);
    const tooLong = await failures(EndImpersonationDto, {
      notes: 'x'.repeat(2001),
      intent_id,
    });
    expect(tooLong.errors.map((error) => error.property)).toEqual(['notes']);
    expect(Object.keys(tooLong.errors[0]?.constraints ?? {})).toContain(
      'maxLength',
    );
  });

  it('BP-BLUEPRINT-0387-001 FR-003 no auth/ or common/ DTO property is left unbounded by the AST scan', () => {
    const srcRoot = resolve(__dirname, '..', '..');
    const offenders = scanDtoProperties(srcRoot)
      .filter(
        (property) =>
          property.id.startsWith('auth/') || property.id.startsWith('common/'),
      )
      .flatMap((property) =>
        unboundedKinds(property).map((kind) => `${kind}::${property.id}`),
      );
    expect(offenders).toEqual([]);
  });
});
