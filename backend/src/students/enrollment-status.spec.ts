import {
  ENROLLMENT_STATUS_ENROLLED,
  ACTIVE_ENROLLMENT_STATUSES,
  ENROLLED_STATUSES,
  enrollmentStatusWhere,
} from './enrollment-status';

/**
 * Regression guard for the `student_enrollments.status` enum drift (audit/
 * launch-final). Writers must stamp the canonical 'enrolled'; readers of the
 * currently-enrolled set must match BOTH 'enrolled' and the legacy 'active'
 * until the data-fix migration runs. These assertions fail loudly if either
 * invariant regresses.
 */
describe('enrollment-status constants', () => {
  it('canonical write value is the schema default "enrolled"', () => {
    expect(ENROLLMENT_STATUS_ENROLLED).toBe('enrolled');
  });

  it('the transitional read filter matches both legacy and canonical values', () => {
    expect([...ACTIVE_ENROLLMENT_STATUSES]).toEqual(['active', 'enrolled']);
    expect(ENROLLED_STATUSES).toEqual(['active', 'enrolled']);
  });

  it('the read filter is a mutable array Prisma `{ in }` accepts', () => {
    // `as const` tuple is read-only; ENROLLED_STATUSES must be a plain string[]
    // so it can be passed straight into a Prisma `{ status: { in: ... } }`.
    const filter: { in: string[] } = { in: ENROLLED_STATUSES };
    expect(filter.in).toContain(ENROLLMENT_STATUS_ENROLLED);
  });

  it('the canonical write value is matched by the read filter (no silent drop)', () => {
    // The exact failure mode of the drift: a row written as 'enrolled' must be
    // returned by a reader filtering the currently-enrolled set, and a legacy
    // 'active' row must be too.
    expect(ENROLLED_STATUSES).toContain(ENROLLMENT_STATUS_ENROLLED);
    expect(ENROLLED_STATUSES).toContain('active');
  });
});

describe('enrollmentStatusWhere', () => {
  it.each(['enrolled', 'active'])(
    'expands %s to both spellings of currently enrolled',
    (status) => {
      expect(enrollmentStatusWhere(status)).toEqual({
        in: ['active', 'enrolled'],
      });
    },
  );

  it.each(['pending', 'completed', 'withdrawn', 'transferred'])(
    'keeps %s an exact match',
    (status) => {
      expect(enrollmentStatusWhere(status)).toBe(status);
    },
  );

  it('returns a fresh array so a caller cannot mutate the shared constant', () => {
    const where = enrollmentStatusWhere('enrolled') as { in: string[] };
    where.in.push('x');
    expect(ENROLLED_STATUSES).toEqual(['active', 'enrolled']);
  });
});
