/**
 * J115, J165, J168: the three academic screens appear to the holder of the id
 * each is bound to, or of the approve duty that also opens it, and to nobody
 * else. Admin role names admit nothing.
 */
import { describe, expect, it } from 'vitest';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';

const NOW = 10_000;
const ROUTES = ['/admin/core-subjects', '/admin/progression-policy', '/admin/duty-rules'];
const seen = (ids: string[]) =>
  filterNavigation(
    ROUTES.map((href) => ({ href, label: href, role: 'school_administrator' })),
    { status: 'ready', admitted: new Set(ids), fetchedAtMs: NOW },
    { nowMs: NOW },
  ).items.map((item) => item.href);

describe('J115, J165, J168 academic catalogue menu entries', () => {
  it.each([
    ['academic.subject.write', '/admin/core-subjects'],
    ['BP-SUBJECT-DESIGNATION-001:APPROVE', '/admin/core-subjects'],
    ['BP-PROGRESSION-POLICY-001:APPROVE', '/admin/progression-policy'],
    ['duty_rules.school.draft', '/admin/duty-rules'],
    ['BP-BLUEPRINT-0420-001:APPROVE', '/admin/duty-rules'],
  ])('the holder of %s sees only %s', (id, href) => {
    expect(seen([id])).toEqual([href]);
  });

  it('a person holding none of the ids sees none of the three', () => {
    expect(seen(['BP-GRANT-ISSUE-001'])).toEqual([]);
  });
});
