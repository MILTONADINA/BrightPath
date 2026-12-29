/**
 * Feature 41 FR-010 route gate (AC1): each gated screen declares the operations
 * that OPEN it (without them it can show nothing), apart from the full list of
 * calls, and every opening operation is one the screen's source calls.
 */
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DETAIL_DECLARATIONS,
  TEACHER_NAV_DECLARATIONS,
  declaredEntryInRelease,
  entryAdmitted,
} from '@/components/navigation/capability-projection/teacherEntries';
import { routeCapabilities, screenOperations } from '../portal-navigation/screen-operations.mjs';

const ROOT = resolve(process.cwd(), '../..');

/**
 * No read opens these: a landing redirect (pages/Dashboard.tsx renders without one), and the
 * grades manager, whose tabs are each admitted on their own.
 */
const OPENS_WITHOUT_A_READ = ['/grades/manager', '/dashboard'];

const rows = () => Object.entries({ ...TEACHER_NAV_DECLARATIONS, ...DETAIL_DECLARATIONS });

describe('opening operations', () => {
  it('declares the grade entry detail screen, which is not the grade entry list', () => {
    expect(DETAIL_DECLARATIONS?.['/teacher/grade-entry/:assessmentId']?.screen)
      .toBe('pages/teacher/GradeEntryDetail.tsx');
  });

  it('names at least one opening operation for every gated screen but the landing redirect', () => {
    const without = rows().filter(([, d]) => !d.opens?.length).map(([href]) => href);
    expect(without).toEqual(OPENS_WITHOUT_A_READ);
  });

  it.each(Object.keys(TEACHER_NAV_DECLARATIONS).concat('/teacher/grade-entry/:assessmentId'))(
    '%s opens only with operations its screen calls',
    (href) => {
      const declaration = TEACHER_NAV_DECLARATIONS[href] ?? DETAIL_DECLARATIONS?.[href];
      expect(declaration?.opens, `${href} declares no opening list`).toBeDefined();
      const called = screenOperations(ROOT, `apps/portal/src/${declaration.screen}`);
      expect(declaration.opens.filter((name) => !called.includes(name))).toEqual([]);
      expect(declaration.opens.filter((name) => !(name in declaration.operations))).toEqual([]);
    },
    60_000,
  );

  it('admits a screen only when every opening requirement is catalogued and admitted', () => {
    const catalogued = new Set(
      rows().flatMap(([, d]) => Object.values(d.operations)).filter((r): r is string => r !== null),
    );
    // With every catalogued requirement admitted, only these screens can open today.
    expect(rows().map(([href]) => href).filter((href) => entryAdmitted(href, catalogued)))
      .toEqual(['/teacher/attendance/configured', '/grades/class-entry', '/grades/manager', '/dashboard']);
    expect(entryAdmitted('/grades/class-entry', new Set())).toBe(false);
    expect(entryAdmitted('/grades/class-entry', new Set(['BP-GRADE-DRAFT-001']))).toBe(true);
  });

  it('names, for each catalogued opening operation, the other capabilities its route accepts', () => {
    const accepted = routeCapabilities(ROOT);
    const expected: Record<string, string[]> = {};
    const declared: Record<string, string[]> = {};
    for (const [href, declaration] of rows()) {
      for (const name of declaration.opens) {
        const requirement = declaration.operations[name];
        if (typeof requirement !== 'string') continue;
        const others = (accepted(name) ?? []).filter((capability) => capability !== requirement);
        if (others.length > 0) expected[`${href} ${name}`] = others;
      }
      for (const [name, others] of Object.entries(declaration.alternatives ?? {})) {
        declared[`${href} ${name}`] = [...others];
      }
    }
    expect(expected).toEqual({
      '/teacher/attendance/configured AttendancePolicyController_current': ['BP-ATTENDANCE-PROJECTION-001'],
    });
    expect(declared).toEqual(expected);
  }, 60_000);

  it('does not let an alternative stand in for the requirement on the release screen list', () => {
    const declarations = {
      '/teacher/x': { screen: 'x', opens: ['Read'], operations: { Read: 'BP-A' }, alternatives: { Read: ['BP-B'] } },
    };
    const offered = (enabled: string) =>
      declaredEntryInRelease('/teacher/x', { mode: 'production', declarations, enabled: new Set([enabled]) });
    expect(offered('BP-A')).toBe(true);
    expect(offered('BP-B')).toBe(false);
  });
});
