import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBffSessionClient } from '@/lib/web-session/bff-session-client';
import { clearCsrfProof, getCsrfProof } from '@/lib/web-session/csrf-proof';
import { answerBodyOf, statusBodyOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';

const principal = {
  userId: '20000000-0000-4000-8000-000000000001',
  tenantId: null,
  role: 'teacher',
  mustChangePassword: false,
};

/** English UI is the profile's only named language. Country/locale is an
 * onboarding input, so these are synthetic candidates, not enabled countries.
 * A response cannot carry school dates, currencies, names or local numbers:
 * stage-one answers are opaque; principal content comes from stage two only.
 * Scope: these fixtures are authored by this test, so they prove that the
 * client consumes the opaque shape under each locale setting. The server's
 * locale invariance is proven in backend/src/auth/r2-response-control-http.spec.ts. */
describe('BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001', () => {
  beforeEach(() => clearCsrfProof());
  afterEach(() => vi.restoreAllMocks());

  it.each(['en-KE', 'en-NG', 'en-ZA'])(
    'BP-GLOBAL-AC-009 %s consumes opaque success and refusal without locale fields',
    async (locale) => {
      vi.spyOn(navigator, 'language', 'get').mockReturnValue(locale);
      const answer = answerBodyOf(principal, 'a'.repeat(43));
      expect(Object.keys(answer).sort()).toEqual(['csrfToken', 'subjectReference']);
      const success = vi.fn(async (url: string) => {
        const data = url.endsWith('/status') ? statusBodyOf(principal, 'a'.repeat(43)) : answer;
        return new Response(JSON.stringify({ success: true, data }), { status: 200 });
      });
      const signedIn = createBffSessionClient({ fetch: success, purge: async () => undefined });
      await expect(signedIn.login('teacher@example.test', 'incorrect')).resolves.toMatchObject({
        ok: true,
      });
      expect(signedIn.getState().kind).toBe('authenticated');
      expect(getCsrfProof()).toBe('a'.repeat(43));

      clearCsrfProof();
      const refusal = vi.fn(
        async () =>
          new Response(JSON.stringify({ success: false, error: { code: 'UNAUTHORIZED' } }), {
            status: 401,
          })
      );
      const refused = createBffSessionClient({ fetch: refusal, purge: async () => undefined });
      await expect(refused.login('teacher@example.test', 'incorrect')).resolves.toEqual({
        ok: false,
        reason: 'invalid',
      });
      expect(refused.getState().kind).not.toBe('authenticated');
      expect(getCsrfProof()).toBeNull();
    }
  );
});
