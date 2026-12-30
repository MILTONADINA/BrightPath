/** Feature 77 FR-032: the menu entry is shown only for the admitted operation. */
import { describe, expect, it } from 'vitest';
import { opensRoute, NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { ACADEMIC_ROLES } from '@/hooks/useCapabilities/roles-academic';
import { addAcademicNavItems } from '@/hooks/useRoleNavigation/nav-academic';
import type { AddItemFn } from '@/hooks/useRoleNavigation/types';

const ROUTE = '/student/thesis';

describe('student thesis menu entry', () => {
  it('is in the student menu', () => {
    const hrefs: string[] = [];
    const add: AddItemFn = (item) => void hrefs.push(item.href);
    addAcademicNavItems(add, (path) => ACADEMIC_ROLES.student.routes.includes(path));
    expect(hrefs).toContain(ROUTE);
  });

  it('opens only for an admitted thesis submission', () => {
    const bound = NAV_OPERATION_BINDINGS[ROUTE];
    expect(bound).toBe('BP-THESIS-SUBMIT-001');
    expect(opensRoute(ROUTE, bound, new Set())).toBe(false);
  });
});
