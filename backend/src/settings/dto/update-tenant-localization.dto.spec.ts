import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdateTenantLocalizationDto } from './update-tenant-localization.dto';

describe('UpdateTenantLocalizationDto', () => {
  it('accepts a valid IANA timezone', async () => {
    const dto = plainToInstance(UpdateTenantLocalizationDto, {
      timezone: 'Africa/Nairobi',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('rejects a non-IANA timezone string (prevents Intl RangeError 500)', async () => {
    const dto = plainToInstance(UpdateTenantLocalizationDto, {
      timezone: 'Foo/Bar',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(1);
    expect(errors[0].constraints).toHaveProperty('isIanaTimezone');
  });

  it('allows omitting timezone (optional field)', async () => {
    const dto = plainToInstance(UpdateTenantLocalizationDto, {
      currency: 'KES',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('canonicalizes a supported lowercase currency before validation', async () => {
    const dto = plainToInstance(UpdateTenantLocalizationDto, {
      currency: '  ngn ',
    });
    expect(dto.currency).toBe('NGN');
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it.each(['ZZZ', 'US', '123'])(
    'rejects unsupported currency %s',
    async (currency) => {
      const dto = plainToInstance(UpdateTenantLocalizationDto, { currency });
      const errors = await validate(dto);
      expect(errors).toHaveLength(1);
      expect(errors[0].constraints).toHaveProperty('isIn');
    },
  );
});

/*
 * Feature 11 D3 anchors (Test Coverage Map, PRODUCT-D3-BPA-COUNTRY-PROFILES).
 * The free-form `settings` of PATCH /settings/tenants may never install a
 * national phone/address/name rule (FR-004, API Requirements, contradiction
 * C3); contact values themselves stay plain data.
 */
describe('country profiles server primitives', () => {
  const settingsErrors = async (settings: unknown) => {
    const dto = plainToInstance(UpdateTenantLocalizationDto, { settings });
    const errors = await validate(dto);
    return errors.filter((error) => error.property === 'settings');
  };

  it('BP-LOCALE-CONTACT-AC-001: A non-Kenyan valid phone/address is not rejected by a Kenyan regex', async () => {
    // A Kenyan pattern cannot be installed through free-form settings, under
    // any key shape or nesting, so it can never reject another country's
    // number or address.
    const kenyanPattern = '^(?:\\+254|0)7\\d{8}$';
    const installs: unknown[] = [
      { phone_regex: kenyanPattern },
      { phoneRegex: kenyanPattern },
      { phonepattern: kenyanPattern },
      { validation: { phone: kenyanPattern } },
      { contact: { phone: { pattern: kenyanPattern } } },
      { address_rules: { postal_code: '^\\d{5}$' } },
      { anything: kenyanPattern },
      { list: ['ok', '/^\\+234[789]\\d{9}$/'] },
    ];
    for (const settings of installs) {
      const errors = await settingsErrors(settings);
      expect(errors).toHaveLength(1);
      expect(errors[0].constraints).toHaveProperty('noNationalContactPattern');
      expect(errors[0].constraints?.noNationalContactPattern).toMatch(
        /country profile/,
      );
    }

    // Valid non-Kenyan contact VALUES are data, not rules, and are accepted
    // unchanged (the DTO never rewrites them).
    const values = {
      school_phone_display: '+234 803 123 4567',
      office_phone: '+20 2 2792 0000',
      helpline: '+251 11 551 7700',
      school_address: 'Plot 12, Rue 10, Medina, Dakar',
      po_box: 'P.O. Box 1234, Kampala',
      date_format: 'DD/MM/YYYY',
      language: 'fr',
    };
    const dto = plainToInstance(UpdateTenantLocalizationDto, {
      settings: values,
    });
    await expect(validate(dto)).resolves.toHaveLength(0);
    expect(dto.settings).toEqual(values);
  });

  it('BP-LOCALE-CONTACT-AC-002: Single-part names, non-Western addresses and configurable family', async () => {
    // A rule that would force a two-part Latin name or a Western address
    // shape is refused, so single-part names and non-Western addresses stay
    // valid; the error is plain language and blames no one.
    const refused: unknown[] = [
      { name_rules: { require_last_name: true } },
      { name_pattern: '^[A-Za-z]+\\s[A-Za-z]+$' },
      { student: { surname: { validator: 'required' } } },
      { addressFormat: '{street} {house_number}, {zip} {city}' },
      { custom: '^[A-Z][a-z]+ [A-Z][a-z]+$' },
    ];
    for (const settings of refused) {
      const errors = await settingsErrors(settings);
      expect(errors).toHaveLength(1);
      const message = errors[0].constraints?.noNationalContactPattern ?? '';
      expect(message).toMatch(
        /^settings cannot hold phone, address or name rules/,
      );
      expect(message).not.toMatch(/you|invalid user|wrong/i);
    }

    // Single-part, Arabic and Ethiopic names, a non-Western address and
    // family labels as plain values are accepted byte-for-byte.
    const values = {
      principal_display_name: 'Amina',
      founder_name: 'محمد بن علي',
      chair_name: 'ኃይለ ማርያም',
      campus_address: 'Behind the Grand Mosque, Quartier Hamdallaye, Bamako',
      family_labels: ['Guardian', 'Grandmother', 'Aunt', 'Sponsor'],
    };
    const dto = plainToInstance(UpdateTenantLocalizationDto, {
      settings: values,
    });
    await expect(validate(dto)).resolves.toHaveLength(0);
    expect(dto.settings).toEqual(values);
  });

  it('refuses settings nested beyond the inspected depth (deny by default)', async () => {
    let deep: Record<string, unknown> = { leaf: 'x' };
    for (let i = 0; i < 12; i += 1) deep = { level: deep };
    const errors = await settingsErrors(deep);
    expect(errors).toHaveLength(1);
    expect(errors[0].constraints?.noNationalContactPattern).toMatch(
      /SETTINGS_TOO_DEEP/,
    );
  });
});
