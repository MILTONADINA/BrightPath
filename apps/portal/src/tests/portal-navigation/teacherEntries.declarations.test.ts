/**
 * P1-56 / Feature 41 FR-010: every teacher navigation entry declares exactly the
 * operations its screen can call. The "can call" side is followed through the
 * screen's imports by screen-operations.mjs; which entries exist, and which screen
 * each one mounts, is rendered in teacherEntries.surfaces.test.tsx.
 */
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEACHER_NAV_DECLARATIONS } from '@/components/navigation/capability-projection/navOperationBindings';
import { catalogueRequirements, publishedOperations, screenOperations } from './screen-operations.mjs';

const ROOT = resolve(process.cwd(), '../..');
const published = publishedOperations(ROOT);
const requirementOf = catalogueRequirements(ROOT);
const entries = Object.keys(TEACHER_NAV_DECLARATIONS).sort();

describe('P1-56 teacher entry declarations', () => {
  it('has declared entries to compare', () => {
    expect(entries.length).toBeGreaterThan(10);
  });

  it.each(entries)('%s declares no operation its screen does not call, and every one it does', (href) => {
    const declaration = TEACHER_NAV_DECLARATIONS[href];
    expect(declaration, `${href} has no declaration`).toBeDefined();
    const called = screenOperations(ROOT, `apps/portal/src/${declaration.screen}`, published);
    const declared = Object.keys(declaration.operations);
    expect(declared.filter((name) => !called.includes(name)), 'declared but not called').toEqual([]);
    expect(called.filter((name) => !declared.includes(name)), 'called but not declared').toEqual([]);
  }, 60_000);

  it('records for each declared operation the requirement the release catalogue gives it', () => {
    const pairs = Object.entries(TEACHER_NAV_DECLARATIONS)
      .flatMap(([href, declaration]) => Object.entries(declaration.operations)
        .map(([name, requirement]) => ({ entry: `${href} ${name}`, name, requirement })));
    expect(pairs.length).toBeGreaterThan(0);
    for (const { entry, name, requirement } of pairs) {
      expect(requirement, entry).toBe(requirementOf(name));
    }
  });
});
