/**
 * P1-56 / Feature 41 FR-010: every teacher navigation entry declares exactly the
 * operations its screen can call. The "can call" side is read from source.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEACHER_NAV_DECLARATIONS } from '@/components/navigation/capability-projection/navOperationBindings';
import { catalogueRequirements, publishedOperations, screenOperations } from './screen-operations.mjs';

const ROOT = resolve(process.cwd(), '../..');
const SRC = resolve(ROOT, 'apps/portal/src');
const published = publishedOperations(ROOT);
const requirementOf = catalogueRequirements(ROOT);
const read = (file: string) => readFileSync(resolve(SRC, file), 'utf8');

/** Entry hrefs a source block lists, so a new entry cannot skip the declaration. */
function hrefs(file: string, from: string, to: string): string[] {
  const block = read(file).split(from)[1]?.split(to)[0];
  if (!block) throw new Error(`Missing navigation block in ${file}: ${from}`);
  return Array.from(block.matchAll(/(?:url|path|href): ["']([^"']+)["']/g), (match) => match[1]);
}

function bottomEntries(file: string): string[] {
  const blocks = read(file).match(/\{\s*(?:id: "[a-z]+",\s*)?(?:icon: \w+,\s*)?(?:label: "[^"]+",\s*)?(?:icon: \w+,\s*)?path: "[^"]+",(?:\s*roles: \[[^\]]*\],)?\s*\}/g);
  if (!blocks?.length) throw new Error(`No bottom navigation entries in ${file}`);
  return blocks
    .filter((block) => !block.includes('roles:') || block.includes('teacher'))
    .map((block) => block.match(/path: "([^"]+)"/)![1]);
}

const surfaces = {
  useRoleNavigation: hrefs('hooks/useRoleNavigation/nav-academic.ts', 'export function addAcademicNavItems', '// Parent'),
  sidebar: hrefs('components/AppSidebar.tsx', '// Teacher\n', '// Parent'),
  iconSidebar: hrefs('components/IconSidebar.tsx', '// Teacher\n', '// Parent'),
  bottomNav: bottomEntries('components/mobile/BottomNav.tsx'),
  bottomNavigation: bottomEntries('components/mobile/BottomNavigation.tsx'),
};
const entries = [...new Set(Object.values(surfaces).flat())].sort();

describe('P1-56 teacher entry declarations', () => {
  it('declares every teacher entry of every navigation surface, and nothing else', () => {
    expect(surfaces.useRoleNavigation).toHaveLength(12);
    expect(surfaces.sidebar).toHaveLength(7);
    expect(surfaces.iconSidebar).toHaveLength(4);
    expect(surfaces.bottomNav).toEqual(['/dashboard', '/students', '/grades/manager', '/settings']);
    expect(surfaces.bottomNavigation).toEqual(['/dashboard', '/students', '/grades/manager', '/settings']);
    expect(Object.keys(TEACHER_NAV_DECLARATIONS).sort()).toEqual(entries);
  });

  it('declares the screen that the route of each entry mounts', () => {
    const routes = readdirSync(resolve(SRC, 'routes'))
      .filter((name) => /^(teacher|shared)\.routes.*\.tsx?$/.test(name))
      .map((name) => read(`routes/${name}`)).join('\n');
    for (const [href, declaration] of Object.entries(TEACHER_NAV_DECLARATIONS)) {
      const specifier = `@/${declaration.screen.replace(/(\/index)?\.tsx?$/, '')}`;
      const component = routes.match(new RegExp(`const (\\w+) = lazy\\w*\\(\\s*\\(\\) => import\\("${specifier}"\\)`))?.[1];
      expect(component, `${href}: no route lazy-loads ${specifier}`).toBeDefined();
      expect(routes, `${href}: ${component} is not mounted there`)
        .toMatch(new RegExp(`["']${href}["'][\\s\\S]{0,250}?\\b${component}\\b`));
    }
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
    for (const [href, declaration] of Object.entries(TEACHER_NAV_DECLARATIONS)) {
      for (const [name, requirement] of Object.entries(declaration.operations)) {
        expect(requirement, `${href} ${name}`).toBe(requirementOf(name));
      }
    }
  });
});
