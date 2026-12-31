/**
 * Feature 41 FR-010.a with FR-009e (J012 to J014): the person the school named
 * for a research act has the menu entry of its screen, and nobody else does.
 */
import { describe, expect, it } from 'vitest';
import { routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import { emittable } from '@/tests/support/capability-stand-in';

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

describe('FR-010.a research approver entries', () => {
  it.each([
    ['university.research_supervisor_assignment.record:APPROVE', SUPERVISION],
    ['university.research_examiner_appointment.record:APPROVE', EXAMINATION],
    ['university.research_result.issue:APPROVE', EXAMINATION],
  ])('FR-010.a: the holder of %s is offered %s only', (id, href) => {
    expect(entriesFor([id])).toEqual([href]);
  });

  it('FR-010.a: a person without any of them is offered neither screen', () => {
    expect(entriesFor([])).toEqual([]);
    expect(entriesFor(['BP-ENROLMENT-SECTION-LINK-001:APPROVE'])).toEqual([]);
  });
});
