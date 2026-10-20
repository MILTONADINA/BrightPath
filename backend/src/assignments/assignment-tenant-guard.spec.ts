import { ForbiddenException } from '@nestjs/common';
import { assertAssignmentMutator } from './assignment-tenant-guard';

/** INV-SEC-027: an empty acting user id must never skip the ownership check. */
describe('assertAssignmentMutator', () => {
  it('rejects an empty user id on an unowned (created_by null) assignment', () => {
    expect(() => assertAssignmentMutator(null, '', ['teacher'])).toThrow(
      ForbiddenException,
    );
  });

  it('rejects an empty user id on a foreign-owned assignment', () => {
    expect(() => assertAssignmentMutator('owner-1', '', ['teacher'])).toThrow(
      ForbiddenException,
    );
  });

  it('rejects a plain teacher who is not the creator', () => {
    expect(() =>
      assertAssignmentMutator('owner-1', 'other', ['teacher']),
    ).toThrow(ForbiddenException);
  });

  it('admits the creator and a privileged role (preservation, INV-SEC-003)', () => {
    expect(() =>
      assertAssignmentMutator('owner-1', 'owner-1', ['teacher']),
    ).not.toThrow();
    expect(() =>
      assertAssignmentMutator('owner-1', 'someone', ['school_admin']),
    ).not.toThrow();
  });
});
