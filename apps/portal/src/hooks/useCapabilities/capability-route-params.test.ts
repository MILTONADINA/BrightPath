/**
 * Role routes with `:param` segments (presentation only; the backend authorizes
 * every call). ProtectedRoute checks the concrete URL, RBACRoute the pattern.
 */
import { describe, expect, it } from 'vitest';
import { capabilityOwnersForRoute, capabilityRouteOwnsPath } from './capability-route-policy';

const LEARNER = '5e1f0007-0000-4000-8000-000000000001';

describe('capability route params', () => {
  it('feature 21 FR-007: the school administrator reaches one learner relationships page by its concrete URL', () => {
    expect(capabilityOwnersForRoute(`/learners/${LEARNER}/relationships`)).toEqual(
      expect.arrayContaining(['admin', 'school_admin', 'principal']),
    );
    expect(capabilityRouteOwnsPath('/learners/:learnerId/relationships', '/learners/:learnerId/relationships')).toBe(true);
  });

  it('a :param root owns exactly its page: no empty segment, child, sibling or parent', () => {
    const root = '/learners/:learnerId/relationships';
    expect(capabilityRouteOwnsPath(root, '/learners//relationships')).toBe(false);
    expect(capabilityRouteOwnsPath(root, `/learners/${LEARNER}/relationships/x`)).toBe(false);
    expect(capabilityRouteOwnsPath(root, `/learners/${LEARNER}/grades`)).toBe(false);
    expect(capabilityRouteOwnsPath(root, `/learners/${LEARNER}`)).toBe(false);
    expect(capabilityRouteOwnsPath(root, '/learners')).toBe(false);
    expect(capabilityOwnersForRoute(`/learners/${LEARNER}/relationships`)).not.toContain('parent');
    expect(capabilityOwnersForRoute(`/learners/${LEARNER}/relationships`)).not.toContain('teacher');
  });

  it('plain roots keep owning their children', () => {
    expect(capabilityRouteOwnsPath('/admin', '/admin/role-grants')).toBe(true);
    expect(capabilityRouteOwnsPath('/admin', '/administrator')).toBe(false);
  });
});
