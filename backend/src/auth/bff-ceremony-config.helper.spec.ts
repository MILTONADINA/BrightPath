import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  BFF_CEREMONY_ENV,
  isBffCeremoniesEnabled,
  loadBffCeremonyConfig,
} from './bff-ceremony-config.helper';

const E = BFF_CEREMONY_ENV;
const valid: Record<string, string> = {
  [E.enabled]: 'true',
  [E.recoveryLinkSeconds]: '1800',
  [E.setupLinkSeconds]: '259200',
  [E.issueWindowSeconds]: '3600',
  [E.issueLimit]: '3',
  [E.claimAttempts]: '5',
  [E.verificationWindowSeconds]: '900',
  [E.verificationLimit]: '5',
};

describe('INV-SEC-030 identity ceremony configuration', () => {
  it('is disabled unless the flag is exactly `true`', () => {
    for (const value of [
      undefined,
      '',
      'TRUE',
      'True',
      '1',
      'yes',
      ' true',
      'true ',
    ])
      expect(isBffCeremoniesEnabled({ ...valid, [E.enabled]: value })).toBe(
        false,
      );
    expect(loadBffCeremonyConfig({})).toBeNull();
    expect(loadBffCeremonyConfig({ [E.enabled]: 'false' })).toBeNull();
    expect(isBffCeremoniesEnabled(valid)).toBe(true);
  });

  it('loads one frozen, bounded configuration with no default of any kind', () => {
    const config = loadBffCeremonyConfig(valid)!;
    expect(config).toEqual({
      recoveryLinkMs: 1_800_000,
      setupLinkMs: 259_200_000,
      issueWindowSeconds: 3600,
      issueLimit: 3,
      claimAttempts: 5,
      verificationWindowSeconds: 900,
      verificationLimit: 5,
    });
    expect(Object.isFrozen(config)).toBe(true);
    for (const variable of Object.values(E).filter((v) => v !== E.enabled)) {
      const { [variable]: _omitted, ...rest } = valid;
      expect(() => loadBffCeremonyConfig(rest)).toThrow(
        `Invalid BFF ceremony configuration: ${variable}`,
      );
    }
  });

  it.each([
    [E.recoveryLinkSeconds, '59', '604801'],
    [E.setupLinkSeconds, '59', '2592001'],
    [E.issueWindowSeconds, '59', '86401'],
    [E.issueLimit, '0', '21'],
    [E.claimAttempts, '0', '11'],
    [E.verificationWindowSeconds, '59', '86401'],
    [E.verificationLimit, '0', '21'],
  ])('bounds %s between safety rails', (variable, below, above) => {
    const refuse = `Invalid BFF ceremony configuration: ${variable}`;
    expect(() =>
      loadBffCeremonyConfig({ ...valid, [variable]: below }),
    ).toThrow(refuse);
    expect(() =>
      loadBffCeremonyConfig({ ...valid, [variable]: above }),
    ).toThrow(refuse);
    for (const malformed of [
      '',
      ' 5',
      '5 ',
      '1e3',
      '-5',
      '5.5',
      '0x10',
      'five',
      '9'.repeat(13),
    ])
      expect(() =>
        loadBffCeremonyConfig({ ...valid, [variable]: malformed }),
      ).toThrow(refuse);
  });

  it('never echoes a configured value in an error', () => {
    let message = '';
    try {
      loadBffCeremonyConfig({ ...valid, [E.issueLimit]: 'canary-value-9' });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain(E.issueLimit);
    expect(message).not.toContain('canary');
  });

  it('documents every variable in backend/.env.example without enabling the ceremonies', () => {
    const example = readFileSync(
      resolve(__dirname, '../../.env.example'),
      'utf8',
    );
    for (const name of Object.values(E))
      expect(example).toMatch(new RegExp(`^(# )?${name}=`, 'm'));
    const assigned = Object.fromEntries(
      example
        .split('\n')
        .filter((line) => /^[A-Z][A-Z0-9_]*=/.test(line))
        .map((line) => [
          line.slice(0, line.indexOf('=')),
          line.slice(line.indexOf('=') + 1),
        ]),
    );
    expect(assigned[E.enabled]).toBe('false');
    expect(loadBffCeremonyConfig(assigned)).toBeNull();
  });
});
