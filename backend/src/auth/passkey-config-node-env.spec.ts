import { resolvePasskeyRelyingParty } from './passkey-config.helper';

describe('resolvePasskeyRelyingParty NODE_ENV fail-closed (INV-SEC-057)', () => {
  it('treats an env record without NODE_ENV as production even when the process is under test', () => {
    expect(process.env.NODE_ENV).toBe('test');
    // Production rejects a plain-http frontend origin; development/test would accept it.
    expect(() =>
      resolvePasskeyRelyingParty({
        FRONTEND_URL: 'http://school.example',
        WEBAUTHN_RP_ID: 'school.example',
        WEBAUTHN_RP_NAME: 'Test school',
        WEBAUTHN_ORIGIN: 'http://school.example',
      } as NodeJS.ProcessEnv),
    ).toThrow();
  });

  it('still accepts the same origin when the record says test explicitly', () => {
    expect(() =>
      resolvePasskeyRelyingParty({
        NODE_ENV: 'test',
        FRONTEND_URL: 'http://localhost:8080',
        WEBAUTHN_RP_ID: 'localhost',
        WEBAUTHN_RP_NAME: 'Test school',
        WEBAUTHN_ORIGIN: 'http://localhost:8080',
      } as NodeJS.ProcessEnv),
    ).not.toThrow();
  });
});
