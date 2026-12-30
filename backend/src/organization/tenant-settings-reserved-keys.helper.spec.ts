import {
  RESERVED_TENANT_SETTINGS_KEYS,
  reservedTenantSettingsKeys,
  reservedTenantSettingsMessage,
} from './tenant-settings-reserved-keys.helper';

describe('reservedTenantSettingsKeys', () => {
  it('returns no keys for non-objects and arrays', () => {
    for (const v of [null, undefined, 'x', 5, true, ['config']])
      expect(reservedTenantSettingsKeys(v)).toEqual([]);
  });

  it('finds reserved top-level keys case-insensitively and ignores others', () => {
    const reserved = RESERVED_TENANT_SETTINGS_KEYS[0];
    expect(
      reservedTenantSettingsKeys({
        [reserved.toUpperCase()]: 1,
        theme: 'dark',
        taxconfig: {},
      }),
    ).toEqual([reserved.toUpperCase(), 'taxconfig']);
    expect(reservedTenantSettingsKeys({ theme: 'dark' })).toEqual([]);
  });

  it('every registered reserved key is detected', () => {
    expect(Array.from(RESERVED_TENANT_SETTINGS_KEYS).length).toBeGreaterThan(0);
    for (const key of RESERVED_TENANT_SETTINGS_KEYS)
      expect(reservedTenantSettingsKeys({ [key]: 1 })).toEqual([key]);
  });

  it('does not look into nested objects', () => {
    expect(reservedTenantSettingsKeys({ nested: { config: 1 } })).toEqual([]);
  });
});

describe('reservedTenantSettingsMessage', () => {
  it('names every offending key and points to the validated endpoints', () => {
    expect(reservedTenantSettingsMessage(['config', 'calendar'])).toBe(
      'settings cannot set config, calendar: these keys have their own validated settings endpoints',
    );
  });
});
