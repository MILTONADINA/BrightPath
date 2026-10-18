/**
 * INV-AUTHZ-034 / INV-TRUTH-001 — empty-navigation copy names the release, not
 * the user's roles, and keeps "could not check" distinct from "nothing here".
 */
import { describe, expect, it } from 'vitest';
import { RELEASE_EMPTY_NAVIGATION } from '@/lib/release/release-copy';

describe('RELEASE_EMPTY_NAVIGATION', () => {
  it('covers exactly the states that can render an empty navigation', () => {
    expect(Object.keys(RELEASE_EMPTY_NAVIGATION).sort()).toEqual([
      'error',
      'loading',
      'nothing',
      'ready',
    ]);
  });

  it('never blames role assignment and has no empty field', () => {
    for (const copy of Object.values(RELEASE_EMPTY_NAVIGATION)) {
      expect(copy.short.length).toBeGreaterThan(0);
      expect(copy.title.length).toBeGreaterThan(0);
      expect(copy.body.length).toBeGreaterThan(0);
      expect(`${copy.title} ${copy.body}`).not.toMatch(/\brole/i);
    }
  });

  it('keeps our failure distinct from a fact about the release', () => {
    const { error, nothing, ready } = RELEASE_EMPTY_NAVIGATION;
    expect(error?.title).not.toBe(nothing?.title);
    expect(error?.title).not.toBe(ready?.title);
    expect(error?.title).toMatch(/couldn't check/i);
    expect(nothing?.title).toMatch(/release/i);
  });
});
