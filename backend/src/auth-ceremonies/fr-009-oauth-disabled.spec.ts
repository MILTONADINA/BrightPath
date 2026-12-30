import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ErrorCode } from '../common/errors/error-codes';
import { isCeremonyRowAdmitted } from './ceremony-catalogue';
import { OAuthCeremonyController } from './oauth-ceremony.controller';

// FR-009 (BP-IDENTITY-OAUTH-001, O-05-1): OAuth is never enabled in release 1;
// no state/PKCE/nonce/callback value can reach a session or mint a JWT.

describe('FR-009 OAuth ceremony disabled', () => {
  it('is never admitted, even with both BFF flags on', () => {
    expect(
      isCeremonyRowAdmitted('BP-IDENTITY-OAUTH-001', {
        BFF_WEB_SESSION_ENABLED: 'true',
        BFF_CEREMONIES_ENABLED: 'true',
      }),
    ).toBe(false);
  });

  it('refuses a replayed or swapped callback before any session', () => {
    const c = new OAuthCeremonyController();
    expect(() =>
      c.callback({
        state: 'swapped',
        code: 'replayed',
        intent_id: 'intent-oauth-01',
      }),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
  });

  it('has no token minting or provider exchange in the controller', () => {
    const src = readFileSync(
      join(__dirname, 'oauth-ceremony.controller.ts'),
      'utf8',
    );
    expect(src).not.toMatch(
      /sign\(|jsonwebtoken|exchangeCodeForSession|signInWithOAuth|Set-Cookie/,
    );
  });
});
