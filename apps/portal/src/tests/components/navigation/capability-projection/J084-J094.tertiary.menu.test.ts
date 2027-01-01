import { describe, expect, it } from 'vitest';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import { tertiaryAdmissionsRoutes } from '@/pages/tertiary/admissions/routes';
import { supportRoutes } from '@/routes/support.routes';
import { EMITTABLE_CAPABILITY_IDS, emittable } from '@/tests/support/capability-stand-in';

const SCREENS: readonly (readonly [string, string])[] = [
  ['/tertiary/academic-periods', 'tertiary.academic_period.draft'],
  ['/tertiary/academic-periods', 'tertiary.academic_period.publish'],
];

const menu = (ids: Iterable<string>, mode = 'development') =>
  filterNavigation(
    buildNavigationItems(() => true, mode),
    { status: 'ready', admitted: emittable(ids), fetchedAtMs: Date.now() },
    { mode },
  ).items.map((item) => item.href);

describe('J094-AC1', () => {
  it('BM-348-AC1 offers Programme enrolments only to a grant holder outside releases', () => {
    const id = 'tertiary.enrolment.create';
    const href = '/tertiary/enrolments';
    expect(menu([id])).toContain(href);
    expect(menu([])).not.toContain(href);
    expect(menu([id], 'production')).not.toContain(href);
    expect(supportRoutes.map((route) => route.path)).toContain(href);
  });
  it.each(SCREENS)('%s is offered to the holder of %s only', (href, id) => {
    expect(menu([id])).toContain(href);
    expect(menu([...EMITTABLE_CAPABILITY_IDS].filter((held) => !held.startsWith('tertiary.academic_period.')))).not.toContain(href);
    expect(menu([id], 'production')).not.toContain(href);
    expect(supportRoutes.map((route) => route.path)).toContain(href);
  });

  // b0101: the admission chain, each page to the holder of its own stored duty.
  it.each([
    ['/tertiary/policies', 'tertiary.policy.publish'],
    ['/tertiary/admission-offerings', 'tertiary.programme.publish'],
    ['/tertiary/new-application', 'tertiary.application.submit'],
    ['/tertiary/admissions', 'tertiary.application.review'],
    ['/tertiary/admissions', 'tertiary.offer.respond'],
    ['/tertiary/admissions', 'tertiary.enrolment.create'],
  ])('%s is offered to the holder of %s', (href, id) => {
    expect(menu([id])).toContain(href);
    expect(menu([])).not.toContain(href);
    expect(menu([id], 'production')).not.toContain(href);
    const routes = [...supportRoutes, ...tertiaryAdmissionsRoutes];
    expect(routes.map((route) => route.path)).toContain(href);
  });
});
