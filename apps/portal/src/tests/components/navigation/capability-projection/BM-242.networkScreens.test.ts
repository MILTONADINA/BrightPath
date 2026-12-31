/**
 * Ledger BM-242: each organization network screen has a menu entry, bound to
 * the named grant that reads it. FR-010.everyBoundScreenEntry then walks each
 * through the real sidebar and route guard.
 */
import { describe, expect, it } from 'vitest';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';

describe('BM-242 organization network screens', () => {
  it.each([
    ['/organization/network/reports', 'institution-model.network-report.read'],
    ['/organization/network/staff-assignments', 'institution-model.staff-assignment.read'],
    ['/organization/network/merchant-bindings', 'institution-model.merchant-binding.read'],
  ])('%s is bound to %s and listed in the menu', (href, id) => {
    expect(NAV_OPERATION_BINDINGS[href]).toBe(id);
    expect(buildNavigationItems(() => true, 'development').map((item) => item.href)).toContain(href);
  });
});
