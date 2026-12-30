import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const readE2e = (name: string) => readFileSync(resolve(process.cwd(), 'e2e', name), 'utf8');

describe('authenticated E2E proof contract', () => {
  it('keeps the empty-submit assertion unconditional and a positive protected-route control', () => {
    const source = readE2e('auth.spec.ts');

    expect(source).not.toContain('if (await submitButton.isVisible())');
    expect(source).toContain(
      "authenticatedTest('an authenticated session can reach a protected portal route'"
    );
    expect(source).toContain('async ({ authedPage }) =>');
    expect(source).toContain("expectAuthenticatedView(authedPage, '/profile'");
    expect(source).toContain('AUTH-02 uses the product sign-out action');
    expect(source).toContain('await signOut.click()');
    expect(source).toContain('expect(persistedSessionKeys).toEqual([])');
    expect(source).toContain("await authedPage.goto('/privacy'");
    expect(source).toContain('await authedPage.reload');
    expect(source).toContain('AUTH-07 session rehydrates after a page reload');
  });

  it('does not claim route-render checks complete student data mutations', () => {
    const source = readE2e('student-enrollment.spec.ts');

    expect(source).not.toContain('Covers E2E-STUDENT-01..04 journeys');
    expect(source).toContain('does not label route-render');
    // The backend-dependent cases no longer skip on an environment flag: they wait for the protected
    // screen's real same-origin read and assert it answered 200 before anything is claimed.
    expect(source).not.toContain('BACKEND_AVAILABLE');
    expect(source).toContain("new URL(response.url()).pathname === '/api/v1/students'");
    expect(source).toContain("'the authenticated student target must be ready'");
    expect(source).toContain("expectAuthenticatedView(page, '/students'");
  });

  it('keeps the dashboard navigation assertion unconditional and authenticated', () => {
    const source = readE2e('dashboard.spec.ts');

    expect(source).toContain("import { authRequirements, test, expect } from './auth.fixture'");
    expect(source).toContain('authRequirements.default.notVerified');
    expect(source).toContain('async ({ authedPage }) =>');
    expect(source).not.toContain('if (await nav.first().isVisible');
    expect(source).toContain('await expect(nav.first()).toBeVisible');
  });
});
