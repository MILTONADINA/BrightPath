/**
 * INV-AUTHZ-343: a `/platform-admin/` page is admitted by grant only through an
 * operation the platform operator alone holds, and never while admission is
 * unknown. The real route guard, capability hook and bindings; only the signed-in
 * user and the projection are stubbed.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';

const state = vi.hoisted(() => ({ projection: { status: 'loading' } as unknown }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'principal-1' }, profile: { id: 'principal-1', tenant_id: null },
    roles: [], hasRole: () => false, isLoading: false,
  }),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => false }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: vi.fn() }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({ useCapabilityProjection: () => state.projection }));

import { RBACRoute } from '@/components/RBACRoute';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { PROJECTION_MAX_AGE_MS } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { untrustedReadView } from '@/components/navigation/capability-projection/capabilityProjectionClient';
import { emittable } from '@/tests/support/capability-stand-in';

// Read the closed role catalogue itself, never a copy of its lists.
const catalogue = readFileSync(
  resolve(process.cwd(), '../../backend/src/auth/role-grants/first-school-role.catalogue.ts'), 'utf8',
);
function held(role: string): string[] {
  const body = catalogue.match(new RegExp(`  ${role}: Object\\.freeze\\(\\[([\\s\\S]*?)\\] as const\\)`))?.[1];
  if (!body) throw new Error(`Missing catalogue role: ${role}`);
  return Array.from(body.matchAll(/'(BP-[A-Z0-9:-]+)'/g), (match) => match[1]);
}
function schoolRoles(): string[] {
  const body = catalogue.match(/export const SCHOOL_ROLES = \[([\s\S]*?)\]/)?.[1];
  if (!body) throw new Error('Missing SCHOOL_ROLES');
  return Array.from(body.matchAll(/'([a-z_]+)'/g), (match) => match[1]);
}

// The operator's own route operations, read from the backend's closed list itself.
function routeOperations(): string[] {
  const source = readFileSync(
    resolve(process.cwd(), '../../backend/src/ux-journeys/platform-operator-operations.helper.ts'), 'utf8',
  );
  const body = source.match(/export const PLATFORM_ROUTE_OPERATION_IDS[^=]*= Object\.freeze\(\[([\s\S]*?)\]\)/)?.[1];
  if (!body) throw new Error('Missing PLATFORM_ROUTE_OPERATION_IDS');
  return Array.from(body.matchAll(/'([a-z_.]+)'/g), (match) => match[1]);
}

const INVITE_PAGE = '/platform-admin/administrator-invitations';
const INVITE_OPERATION = 'identity.platform_administrator.invitation_issue';
const SIGNALS_PAGE = '/platform-admin/signals';
const ready = (ids: string[], fetchedAtMs = Date.now()): CapabilityProjection =>
  ({ status: 'ready', admitted: emittable(ids), fetchedAtMs });

function mount(path: string, projection: CapabilityProjection) {
  state.projection = projection;
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <RBACRoute path={path}><p>operator page</p></RBACRoute>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('INV-AUTHZ-343 operator page grant admission', () => {
  beforeEach(() => { state.projection = { status: 'loading' }; });

  it('every platform-admin binding names an operation only the platform operator holds', () => {
    const operator = [...held('platform_operator'), ...routeOperations()];
    const school = new Set(schoolRoles().flatMap(held));
    expect(schoolRoles()).toContain('school_administrator');
    const bound = Object.entries(NAV_OPERATION_BINDINGS).filter(([route]) => route.startsWith('/platform-admin/'));
    expect(bound.length).toBeGreaterThan(0);
    expect(bound.filter(([, id]) => !operator.includes(id) || school.has(id))).toEqual([]);
  });

  it('binds the invitation page to the operation the backend publishes for it', () => {
    // operator claims and signals: J023–J027 exact publication vocabulary.
    expect(routeOperations()).toEqual([INVITE_OPERATION,
      'platform.plan_entitlements.list', // feature 36 J091
      'access.duty_rules.platform.draft_list', // feature 82 J168
      'profile.claims.tenant_read', 'profile.claims.check', 'profile.budget.record',
      'profile.locale.evidence_submit', 'profile.locale.admit',
<<<<<<< ours
      'ops.signal_inventory.draft',
      'ops.webhook_retention.manage', 'ops.job_retention.manage', // J198, J202
      'ops.signal_inventory.approve',
      'release.cohort_membership.draft_list',
      // J056 (CTO default 23): the platform performance duty's screen id.
      'platform.performance.read',
      'platform.feature_catalogue.list', // feature 36 J111
      'platform.country_profile.publish', // P5-44
=======
      'ops.signal_inventory.draft', 'ops.signal_inventory.approve',
      // operator release control: published only to a rostered grant holder.
      'release.manifest.read', 'release.cohort.read', 'release.manifest.draft',
      'release.manifest.admit', 'release.manifest.transition',
      'saas.catalog.offer_list', 'saas.catalog.offer_draft', 'saas.catalog.offer_approve',
      'saas.trial.start', 'saas.suspend.apply', 'saas.suspend.lift',
>>>>>>> theirs
    ]);
    expect(NAV_OPERATION_BINDINGS[INVITE_PAGE]).toBe(INVITE_OPERATION);
  });

  it('a school administrator holding BP-INVITATION-ISSUE-001 does not mount the invitation page', () => {
    expect(held('school_administrator')).toContain('BP-INVITATION-ISSUE-001');
    mount(INVITE_PAGE, ready(held('school_administrator')));
    expect(screen.queryByText('operator page')).not.toBeInTheDocument();
    expect(screen.getByText('Access Denied')).toBeInTheDocument();
  });

  it('the harness mounts an operator page whose own operation is admitted', () => {
    mount(SIGNALS_PAGE, ready(['BP-OPS-SIGNAL-001']));
    expect(screen.getByText('operator page')).toBeInTheDocument();
  });

  const unknown: ReadonlyArray<readonly [string, () => CapabilityProjection]> = [
    ['loading', () => ({ status: 'loading' })],
    ['unavailable', () => ({ status: 'unavailable', failure: 'load_failed', view: untrustedReadView(), atMs: Date.now() })],
    ['stale', () => ready(['BP-OPS-SIGNAL-001', INVITE_OPERATION], Date.now() - PROJECTION_MAX_AGE_MS - 1_000)],
  ];
  it.each(unknown)('mounts no operator page while admission is %s', (_name, projection) => {
    for (const path of [INVITE_PAGE, SIGNALS_PAGE]) {
      const view = mount(path, projection());
      expect(screen.queryByText('operator page')).not.toBeInTheDocument();
      view.unmount();
    }
  });
});
