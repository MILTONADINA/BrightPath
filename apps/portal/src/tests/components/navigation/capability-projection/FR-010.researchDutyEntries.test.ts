/**
 * Feature 41 FR-010.a with FR-009e (J011, J015): the person the school named
 * for ethics approval or data grants has that menu entry, and nobody else does.
 */
import { describe, expect, it } from 'vitest';
import { routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import { emittable } from '@/tests/support/capability-stand-in';

const ETHICS = '/university/research/ethics';
const GRANTS = '/university/research/data-grants';
const SUPERVISION = '/university/research/supervision';
const EXAMINATION = '/university/research/examination';

function entriesFor(ids: string[]): string[] {
  const projection: CapabilityProjection = { status: 'ready', admitted: emittable(ids), fetchedAtMs: Date.now() };
  const shown: string[] = [];
  addBoundScreenNavItems(
    (item) => shown.push(item.href),
    (route) => routeAdmittedByGrant(route, projection),
  );
  return shown.filter((href) => href.startsWith('/university/research/'));
}

describe('FR-010.a research approval entries', () => {
  it.each([
    ['university.research_ethics_approval.record:APPROVE', ETHICS],
    ['university.research_data_grant.issue:APPROVE', GRANTS],
    ['university.research_supervisor_assignment.record:APPROVE', SUPERVISION],
    ['university.research_examiner_appointment.record:APPROVE', EXAMINATION],
    ['university.research_result.issue:APPROVE', EXAMINATION],
  ])('FR-010.a: the holder of %s is offered %s only', (id, href) => {
    expect(entriesFor([id])).toEqual([href]);
  });

  it('FR-010.a: a person without either is offered none of these screens', () => {
    expect(entriesFor([])).toEqual([]);
    expect(entriesFor(['BP-ENROLMENT-SECTION-LINK-001:APPROVE'])).toEqual([]);
  });
});
