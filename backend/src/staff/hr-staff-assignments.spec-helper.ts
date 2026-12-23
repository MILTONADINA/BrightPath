import { assignmentFixture } from '../boarding/assignment-lifecycle.spec-helper';

export function hrAssignmentFixture() {
  const f = assignmentFixture();
  const employment = {
    id: 'employment-1',
    tenant_id: 'tenant-1',
    organization_id: 'school-1',
    staff_id: 'staff-1',
    status: 'active',
    effective_from: new Date('2026-01-01'),
    effective_to: null as Date | null,
  };
  const tx = {
    ...f.tx,
    staff: {
      findFirst: jest.fn(() =>
        Promise.resolve<{ id: string; user_id: string } | null>({
          id: 'staff-1',
          user_id: 'person-1',
        }),
      ),
    },
    hr_employments: {
      findFirst: jest.fn(() =>
        Promise.resolve<typeof employment | null>(employment),
      ),
    },
    hr_exit_transitions: {
      findFirst: jest.fn(() => Promise.resolve<{ id: string } | null>(null)),
    },
    staff_departments: {
      findFirst: jest.fn(() =>
        Promise.resolve<{ id: string } | null>({ id: 'department-link-1' }),
      ),
    },
    classes: {
      findFirst: jest.fn(() =>
        Promise.resolve<{ id: string } | null>({ id: 'class-1' }),
      ),
    },
    subject_assignments: {
      findFirst: jest.fn(() =>
        Promise.resolve<{ id: string } | null>({ id: 'subject-assignment-1' }),
      ),
    },
    hr_staff_assignments: f.tx.boarding_welfare_assignments,
    hr_staff_assignment_endings: f.tx.boarding_welfare_assignment_endings,
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn((work: (db: typeof tx) => Promise<unknown>) =>
      f.prisma.$transaction(() => work(tx)),
    ),
  };
  return { ...f, prisma, tx, employment };
}
