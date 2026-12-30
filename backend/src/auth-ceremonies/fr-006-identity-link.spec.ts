import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isCeremonyRowAdmitted } from './ceremony-catalogue';
import { decideLink } from './identity-link-policy.helper';

// FR-006 (BP-IDENTITY-LINK-001): a provider identity is linked only after fresh
// proof and conflict review; email equality never links or merges; disabled
// in release 1 (O-05-1).

const P1 = '30000000-0000-4000-8000-000000000061';
const P2 = '30000000-0000-4000-8000-000000000062';
const ON = { BFF_WEB_SESSION_ENABLED: 'true', BFF_CEREMONIES_ENABLED: 'true' };

describe('FR-006 identity link', () => {
  it('is never admitted in release 1', () => {
    expect(isCeremonyRowAdmitted('BP-IDENTITY-LINK-001', ON)).toBe(false);
  });

  it('requires a fresh verified proof', () => {
    expect(
      decideLink({
        principalId: P1,
        subjectHeldBy: null,
        freshProofVerified: false,
      }),
    ).toEqual({
      ok: false,
      reason: 'PROOF_REQUIRED',
    });
  });

  it('treats a subject held by another principal as a collision, never a merge', () => {
    expect(
      decideLink({
        principalId: P1,
        subjectHeldBy: P2,
        freshProofVerified: true,
      }),
    ).toEqual({
      ok: false,
      reason: 'COLLISION',
    });
  });

  it('refuses re-linking an already linked subject', () => {
    expect(
      decideLink({
        principalId: P1,
        subjectHeldBy: P1,
        freshProofVerified: true,
      }),
    ).toMatchObject({
      reason: 'ALREADY_LINKED',
    });
  });

  it('has no email input anywhere in the link decision or service', () => {
    for (const f of [
      'identity-link-policy.helper.ts',
      'identity-link.service.ts',
    ]) {
      // Code only: the policy's doc comment explains why no email is accepted.
      const code = readFileSync(join(__dirname, f), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/[^\n]*/g, '');
      expect(code).toMatch(/decideLink|IdentityLink/);
      expect(code).not.toMatch(/\bemail\b/i);
    }
  });
});
