import { resolvePasskeyRelyingParty } from './passkey-config.helper';

const configured = {
  NODE_ENV: 'production',
  FRONTEND_URL: 'https://portal.example.test',
  WEBAUTHN_RP_ID: 'example.test',
  WEBAUTHN_RP_NAME: 'Test school',
  WEBAUTHN_ORIGIN: 'https://portal.example.test',
};
it.each([
  'FRONTEND_URL',
  'WEBAUTHN_RP_ID',
  'WEBAUTHN_RP_NAME',
  'WEBAUTHN_ORIGIN',
])(
  'refuses absent, empty and whitespace %s rather than deriving identity',
  (name) => {
    for (const value of [undefined, '', '   ']) {
      expect(() =>
        resolvePasskeyRelyingParty({ ...configured, [name]: value }),
      ).toThrow('Passkey authentication is not configured safely');
    }
  },
);
it('uses only explicitly configured development origins', () => {
  expect(
    resolvePasskeyRelyingParty({
      NODE_ENV: 'test',
      FRONTEND_URL: 'http://localhost:8080',
      WEBAUTHN_RP_ID: 'localhost',
      WEBAUTHN_RP_NAME: 'Test school',
      WEBAUTHN_ORIGIN: 'http://localhost:8080',
    }).origins,
  ).toEqual(['http://localhost:8080']);
});
