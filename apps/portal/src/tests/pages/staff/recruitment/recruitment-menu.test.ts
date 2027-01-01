/**
 * Feature 32 and feature 41 FR-010.a: each of the seven staff recruitment screens
 * has a menu entry that opens for the named capability its act needs (the id
 * GET /me/capabilities answers a holder of the stored grant on a non-restricted
 * stack), for no other id, and in no release build.
 */
import { describe, expect, it } from 'vitest';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';

const SCREENS = [
  ['/portal/staff/recruitment/policies', 'Recruitment Policy', 'recruitment.policy.manage'],
  ['/portal/staff/recruitment/requisitions', 'Job Requisitions', 'recruitment.requisition.publish'],
  ['/portal/staff/recruitment/applications', 'Job Applications', 'recruitment.application.review'],
  ['/portal/staff/recruitment/interviews', 'Interview Scorecards', 'recruitment.interview.score'],
  ['/portal/staff/recruitment/decisions', 'Hiring Decisions', 'recruitment.decision.record'],
  ['/portal/staff/recruitment/offers', 'Job Offers', 'recruitment.offer.issue'],
  ['/portal/staff/recruitment/conversion', 'Hiring Conversion', 'recruitment.conversion.complete'],
] as const;

const holding = (id: string) => ({
  status: 'ready' as const,
  admitted: new Set([id]),
  fetchedAtMs: Date.now(),
});

const offered = (id: string, mode: string) =>
  filterNavigation(buildNavigationItems(() => true, mode), holding(id), { mode })
    .items.filter((item) => item.href.startsWith('/portal/staff/recruitment/'))
    .map((item) => [item.href, item.label]);

describe('staff recruitment menu entries', () => {
  it.each(SCREENS)('%s is offered to a holder of its capability', (href, label, id) => {
    expect(offered(id, 'development')).toEqual([[href, label]]);
    expect(routeAdmittedByGrant(href, holding(id))).toBe(true);
  });

  it('offers nothing to a holder of an unrelated id', () => {
    expect(offered('recruitment.check.manage', 'development')).toEqual([]);
    expect(offered('BP-GRANT-REVOKE-001', 'development')).toEqual([]);
  });

  it.each(SCREENS)('%s is in no release build', (_href, _label, id) => {
    expect(offered(id, 'production')).toEqual([]);
  });
});
