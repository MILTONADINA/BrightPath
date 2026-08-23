import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const readE2e = (name: string) =>
  readFileSync(resolve(process.cwd(), 'e2e', name), 'utf8');

describe('authenticated E2E proof contract', () => {
  it('keeps the empty-submit assertion unconditional and a positive protected-route control', () => {
    const source = readE2e('auth.spec.ts');

    expect(source).not.toContain('if (await submitButton.isVisible())');
    expect(source).toContain(
      "authenticatedTest('an authenticated session can reach a protected portal route'",
    );
    expect(source).toContain("async ({ authedPage }) =>");
    expect(source).toContain('toHaveURL(/\\/profile');
  });

  it('keeps the dashboard navigation assertion unconditional and authenticated', () => {
    const source = readE2e('dashboard.spec.ts');

    expect(source).toContain("import { test, expect } from './auth.fixture'");
    expect(source).toContain('async ({ authedPage }) =>');
    expect(source).not.toContain('if (await nav.first().isVisible');
    expect(source).toContain('await expect(nav.first()).toBeVisible');
  });
});
