/**
 * feature-62 SR-004: what the sender check asks of a governed assignment. The
 * school tie cannot be told apart by any row (the class tie, the class's own
 * school predicate and the fragment's class-school join already imply it), so
 * it is pinned here; the rows are proven by the repo-contract test.
 */
import { fakeDb } from '../../departments/school-records/school-record-fake-db.spec-helper';
import { isSenderAssignedToClass } from './message-class-audience.helper';

describe('class message sender, governed branch SQL', () => {
  it('ties the governed row to this class, this school and this sender', async () => {
    const db = fakeDb();
    await isSenderAssignedToClass(
      db.prisma,
      { tenantId: 'tenant-a', organizationId: 'school-a', classId: 'class-a' },
      'sender-a',
    );
    const [query] = db.sql;
    const text = query.sql.replace(/\s+/g, ' ');
    const boundAt = (clause: string) => {
      expect(text).toContain(clause);
      return query.values[
        text.slice(0, text.indexOf(clause)).split('?').length - 1
      ];
    };
    expect(text).toContain('governed.class_id = school_class.id');
    expect(boundAt('governed.organization_id = ?')).toBe('school-a');
    expect(boundAt('governed.user_id = ?')).toBe('sender-a');
  });
});
