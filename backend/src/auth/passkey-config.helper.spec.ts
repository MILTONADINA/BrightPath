import { ServiceUnavailableException } from '@nestjs/common';
import { resolvePasskeyRelyingParty } from './passkey-config.helper';

describe('resolvePasskeyRelyingParty', () => {
  it('returns an exact production RP and sorted allowlist', () => {
    expect(
      resolvePasskeyRelyingParty({
        NODE_ENV: 'production',
        FRONTEND_URL: 'https://portal.brightpath.example',
        WEBAUTHN_RP_ID: 'brightpath.example',
        WEBAUTHN_RP_NAME: 'BrightPath Schools',
        WEBAUTHN_ORIGIN:
          'https://staff.brightpath.example,https://portal.brightpath.example',
      }),
    ).toEqual({
      rpId: 'brightpath.example',
      rpName: 'BrightPath Schools',
      origins: [
        'https://portal.brightpath.example',
        'https://staff.brightpath.example',
      ],
    });
  });

  it.each([
    {
      FRONTEND_URL: 'http://portal.brightpath.example',
      WEBAUTHN_RP_ID: 'brightpath.example',
    },
    {
      FRONTEND_URL: 'https://portal.brightpath.example/path',
      WEBAUTHN_RP_ID: 'brightpath.example',
    },
    {
      FRONTEND_URL: 'https://portal.brightpath.example',
      WEBAUTHN_RP_ID: '*.brightpath.example',
    },
    {
      FRONTEND_URL: 'https://unrelated.example',
      WEBAUTHN_RP_ID: 'brightpath.example',
    },
    {
      FRONTEND_URL: 'https://user:secret@portal.brightpath.example',
      WEBAUTHN_RP_ID: 'brightpath.example',
    },
  ])('fails closed for an unsafe RP contract: %o', (unsafe) => {
    // Every other setting is complete, so only the named defect can refuse.
    expect(() =>
      resolvePasskeyRelyingParty({
        NODE_ENV: 'production',
        WEBAUTHN_RP_NAME: 'Test school',
        WEBAUTHN_ORIGIN: 'https://portal.brightpath.example',
        ...unsafe,
      }),
    ).toThrow(ServiceUnavailableException);
  });

  it('permits only explicit localhost development origins', () => {
    const config = resolvePasskeyRelyingParty({
      NODE_ENV: 'test',
      FRONTEND_URL: 'http://localhost:8080',
      WEBAUTHN_RP_ID: 'localhost',
      WEBAUTHN_RP_NAME: 'Test school',
      WEBAUTHN_ORIGIN: 'http://localhost:8080,http://localhost:5173',
    });
    expect(config.origins).toEqual([
      'http://localhost:5173',
      'http://localhost:8080',
    ]);
  });

  it.each([
    {},
    { FRONTEND_URL: 'https://app.brightpath.test?redirect=elsewhere' },
    { FRONTEND_URL: 'https://app.brightpath.test#fragment' },
    { FRONTEND_URL: 'ftp://app.brightpath.test' },
  ])(
    'rejects incomplete or non-origin configuration even in development: %o',
    (env) => {
      const complete = {
        WEBAUTHN_RP_ID: 'app.brightpath.test',
        WEBAUTHN_RP_NAME: 'Test school',
        WEBAUTHN_ORIGIN: 'https://app.brightpath.test',
      };
      expect(() =>
        resolvePasskeyRelyingParty({
          NODE_ENV: 'test',
          ...('FRONTEND_URL' in env ? complete : {}),
          ...env,
        }),
      ).toThrow(ServiceUnavailableException);
    },
  );
});
