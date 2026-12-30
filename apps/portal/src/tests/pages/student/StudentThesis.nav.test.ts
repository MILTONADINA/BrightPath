/**
 * Feature 77 FR-032: the student menu carries the entry, and like every other
 * learner entry it names no capability: none is emitted for a learner.
 */
import { describe, expect, it } from 'vitest';
import { operationIdOf } from '@/components/navigation/capability-projection/filterNavigation';
import { ACADEMIC_ROLES } from '@/hooks/useCapabilities/roles-academic';
import { addAcademicNavItems } from '@/hooks/useRoleNavigation/nav-academic';
import type { AddItemFn, NavItem } from '@/hooks/useRoleNavigation/types';

const ROUTE = '/student/thesis';

function studentItems(): NavItem[] {
  const items: NavItem[] = [];
  const add: AddItemFn = (item) => void items.push(item);
  addAcademicNavItems(add, (path) => ACADEMIC_ROLES.student.routes.includes(path));
  return items;
}

describe('student thesis menu entry', () => {
  it('is in the student menu', () => {
    expect(studentItems().map((item) => item.href)).toContain(ROUTE);
  });

  it('names no capability the server cannot emit, so a projected menu hides it', () => {
    const entry = studentItems().find((item) => item.href === ROUTE);
    expect(entry && operationIdOf(entry)).toBeNull();
  });
});
