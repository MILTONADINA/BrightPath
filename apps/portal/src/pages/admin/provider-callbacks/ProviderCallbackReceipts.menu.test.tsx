/**
 * Feature 55: the receipt screen is offered to a stored holder of the receipt
 * read capability (the id GET /me/capabilities emits) and to nobody else.
 */
import { expect, it, vi } from 'vitest';
import { NAV_OPERATION_BINDINGS, opensRoute } from '@/components/navigation/capability-projection/navOperationBindings';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';

const ROUTE = '/admin/integrations/callbacks';

const offered = (admitted: ReadonlySet<string>) => {
  const add = vi.fn();
  addBoundScreenNavItems(add, (path) => path in NAV_OPERATION_BINDINGS && opensRoute(path, NAV_OPERATION_BINDINGS[path], admitted));
  return add.mock.calls.map(([item]) => item.href);
};

it('offers Provider Callbacks to a stored holder of provider.callback.receipt.read', () => {
  expect(offered(new Set(['provider.callback.receipt.read']))).toContain(ROUTE);
});

it('does not offer it without that grant', () => {
  expect(offered(new Set(['provider.callback.reconcile', 'BP-GRADE-PUBLISH-001']))).not.toContain(ROUTE);
});
