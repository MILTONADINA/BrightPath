import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  loadTransactionalMailConfig,
  TRANSACTIONAL_MAIL_ENV,
} from './transactional-mail.config';

const ORIGIN = 'https://portal.brightpath.example';
const E = TRANSACTIONAL_MAIL_ENV;

describe('INV-SEC-031 transactional mail configuration', () => {
  it.each([{}, { [E.provider]: '' }, { [E.provider]: 'disabled' }])(
    'is DISABLED by default and needs nothing else (%j)',
    (env) => {
      expect(loadTransactionalMailConfig(env)).toEqual({
        provider: 'disabled',
        origin: null,
        from: null,
      });
    },
  );

  it('selects a provider only by an explicit exact value', () => {
    for (const value of ['Resend', 'RESEND', 'ses', 'smtp', 'true', ' resend'])
      expect(() =>
        loadTransactionalMailConfig({
          [E.provider]: value,
          [E.origin]: ORIGIN,
        }),
      ).toThrow(`Invalid transactional mail configuration: ${E.provider}`);
  });

  it('builds every link from the exact HTTPS portal origin and nothing else', () => {
    const base = { [E.provider]: 'capture' };
    expect(
      loadTransactionalMailConfig({ ...base, [E.origin]: ORIGIN }).origin,
    ).toBe(ORIGIN);
    expect(
      loadTransactionalMailConfig({ ...base, [E.origin]: `${ORIGIN}/` }).origin,
    ).toBe(ORIGIN);
    for (const bad of [
      undefined,
      '',
      'http://portal.brightpath.example',
      `${ORIGIN}/accept`,
      `${ORIGIN}/?x=1`,
      'https://user:pass@portal.brightpath.example',
      'https://*.brightpath.example',
      'not a url',
      `https://${'a'.repeat(2050)}.example`,
    ])
      expect(() =>
        loadTransactionalMailConfig({ ...base, [E.origin]: bad }),
      ).toThrow(`Invalid transactional mail configuration: ${E.origin}`);
  });

  it('refuses the capture adapter in any production or hosted runtime', () => {
    const env = { [E.provider]: 'capture', [E.origin]: ORIGIN };
    expect(loadTransactionalMailConfig(env).provider).toBe('capture');
    expect(
      loadTransactionalMailConfig({ ...env, NODE_ENV: 'test' }).provider,
    ).toBe('capture');
    for (const hosted of [
      { NODE_ENV: 'production' },
      { VERCEL: '1' },
      { VERCEL_ENV: 'preview' },
    ])
      expect(() => loadTransactionalMailConfig({ ...env, ...hosted })).toThrow(
        `Invalid transactional mail configuration: ${E.provider}`,
      );
  });

  it('requires an explicit sender and credential for resend and never defaults either', () => {
    const base = { [E.provider]: 'resend', [E.origin]: ORIGIN };
    expect(() => loadTransactionalMailConfig(base)).toThrow(
      `Invalid transactional mail configuration: ${E.resendApiKey}`,
    );
    expect(() =>
      loadTransactionalMailConfig({ ...base, [E.resendApiKey]: '   ' }),
    ).toThrow(E.resendApiKey);
    const keyed = { ...base, [E.resendApiKey]: 're_isolated_test_key' };
    expect(() => loadTransactionalMailConfig(keyed)).toThrow(E.from);
    for (const bad of [
      'no-address',
      'a@b',
      'Two <a@b.example>, <c@d.example>',
      'Name <a@b.example>\r\nBcc: x@y.example',
      `${'x'.repeat(330)}@b.example`,
    ])
      expect(() =>
        loadTransactionalMailConfig({ ...keyed, [E.from]: bad }),
      ).toThrow(E.from);
    for (const good of [
      'noreply@mail.brightpath.example',
      'BrightPath <noreply@mail.brightpath.example>',
    ])
      expect(loadTransactionalMailConfig({ ...keyed, [E.from]: good })).toEqual(
        { provider: 'resend', origin: ORIGIN, from: good },
      );
  });

  it('never echoes a configured value in an error', () => {
    const secret = 'https://user:topsecretcanary@portal.brightpath.example';
    let message = '';
    try {
      loadTransactionalMailConfig({
        [E.provider]: 'capture',
        [E.origin]: secret,
      });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain(E.origin);
    expect(message).not.toContain('topsecretcanary');
  });

  it('documents its variables in backend/.env.example without selecting a provider', () => {
    const example = readFileSync(
      resolve(__dirname, '../../.env.example'),
      'utf8',
    );
    for (const name of [E.provider, E.from])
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
    // Shipping the example as-is must leave the provider DISABLED.
    expect(loadTransactionalMailConfig(assigned).provider).toBe('disabled');
    expect(assigned[E.provider]).toBeUndefined();
  });
});
