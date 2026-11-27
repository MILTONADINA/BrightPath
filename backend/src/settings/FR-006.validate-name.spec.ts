/**
 * FR-006 (BP-LOCALE-NAMES-001 / BP-LOCALE-NAMES-AC-001, AC-002):
 * POST /settings/locale/validate-name preserves culturally varied Unicode
 * names: no first/last split, no ASCII folding, no case change and no Unicode
 * normalization. Only identifiers with a specified contract are normalized.
 * Written, not run (owner order 2026-11-10).
 */
import type { Request } from 'express';
import type { PrismaService } from '../prisma/prisma.service';
import { CountryProfilesController } from './country-profiles.controller';
import { CountryProfilesService } from './country-profiles.service';
import {
  normalizeIdentifier,
  validateName,
} from './country-profiles-locale.helper';

const ACTOR = '44444444-4444-4444-8444-444444444444';
const TENANT = '11111111-1111-4111-8111-111111111111';
const req = { user: { sub: ACTOR, tenant_id: TENANT } } as unknown as Request;

function build() {
  // validate-name reads nothing from the database; any Prisma call is a defect.
  const prisma = new Proxy(
    {},
    {
      get: () => {
        throw new Error('validate-name must not touch Prisma');
      },
    },
  );
  return new CountryProfilesController(
    new CountryProfilesService(prisma as unknown as PrismaService),
  );
}

const bytes = (value: string) => Buffer.from(value, 'utf8').toString('hex');

/** NFD forms: base letter plus combining marks, deliberately not NFC. */
const COMBINING_YORUBA = 'Ọláọlúwa';
const COMBINING_LATIN = 'Zoé Adélájá';

const NAMES: ReadonlyArray<[string, string]> = [
  ['single-part', 'Amara'],
  ['multi-part', 'Chukwuemeka Obi Okonkwo-Adeyemi'],
  ['Arabic', 'محمد بن عبد الله'],
  ['Ethiopic multi-part', 'ኃይለ ሥላሴ'],
  ['Ethiopic single-part', 'አበበ'],
  ['Tifinagh', 'ⵜⴰⵎⴰⵣⵉⵖⵜ'],
  ['combining marks (Yoruba NFD)', COMBINING_YORUBA],
  ['combining marks (Latin NFD)', COMBINING_LATIN],
  ['long (1000 code points)', 'ሀ'.repeat(1000)],
  ['lower-case particle', 'wa Thiong’o'],
];

describe('FR-006 validate-name preserves the name exactly', () => {
  it.each(NAMES)('a %s name is valid with preserved:true', (_label, name) => {
    const controller = build();
    const before = bytes(name);
    const dto = { value: name };
    expect(controller.validateName(req, dto)).toEqual({
      valid: true,
      preserved: true,
      reasons: [],
    });
    // Byte-identical: nothing folded, split, trimmed or normalized.
    expect(bytes(dto.value)).toBe(before);
  });

  it.each(NAMES)(
    'the %s verdict never returns a split, folded or normalized form',
    (_label, name) => {
      const verdict = validateName(null, name);
      expect(Object.keys(verdict).sort()).toEqual([
        'preserved',
        'reasons',
        'valid',
      ]);
      expect(JSON.stringify(verdict)).not.toMatch(
        /first_name|last_name|given|family|ascii|normalized/i,
      );
    },
  );

  it('NFD names are not recomposed: the NFD and NFC forms stay distinct', () => {
    const nfd = COMBINING_YORUBA;
    const nfc = nfd.normalize('NFC');
    expect(nfd).not.toBe(nfc);
    const dto = { value: nfd };
    build().validateName(req, dto);
    expect(dto.value).toBe(nfd);
    expect(dto.value).not.toBe(nfc);
  });

  it('a name longer than 1000 code points is rejected without changing it', () => {
    const name = 'ሀ'.repeat(1001);
    const verdict = validateName(null, name);
    expect(verdict).toMatchObject({ valid: false, preserved: true });
    expect(verdict.reasons[0]).toMatchObject({ code: 'NAME_TOO_LONG' });
    expect(name.length).toBe(1001);
  });

  it('a single-part name gets no "last name required" style refusal', () => {
    const verdict = validateName(
      { rule_id: 'ET-NAME-1', max_length: 1000 },
      'አበበ',
    );
    expect(verdict.valid).toBe(true);
    expect(verdict.reasons).toEqual([]);
  });

  it('names have no normalization contract; only listed identifiers are normalized', () => {
    expect(() => normalizeIdentifier('NAME', 'Amara')).toThrow(
      /No normalization contract/,
    );
    expect(() => normalizeIdentifier('FULL_NAME', 'Amara')).toThrow(
      /No normalization contract/,
    );
    expect(normalizeIdentifier('COUNTRY_CODE', ' et ')).toBe('ET');
    expect(normalizeIdentifier('PHONE_E164', '+251 91 123 4567')).toBe(
      '+251911234567',
    );
  });
});
