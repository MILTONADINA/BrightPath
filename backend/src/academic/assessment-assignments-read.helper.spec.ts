import { NotFoundException } from '@nestjs/common';
import {
  listAssignmentHolders,
  listMyAssignments,
} from './assessment-assignments-read.helper';
import * as structure from './academic-structure.helper';
import * as persistence from './assessment-definition-persistence.helper';
import * as readActor from './assessment-read-actor.helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

jest.mock('./assessment-definition-persistence.helper', () => ({
  assertSchoolInTenant: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./assessment-read-actor.helper', () => ({
  isSchoolWideReader: jest.fn(),
}));
jest.mock('./academic-structure.helper', () => ({
  academicNotFound: () => new NotFoundException('Academic record not found'),
  hasLiveSubjectCohortAssignment: jest.fn(),
  keysetPage: <T>(rows: T[], limit: number, c: (r: T) => string) => {
    const items = rows.slice(0, limit);
    const has_more = rows.length > limit;
    return {
      items,
      has_more,
      next_cursor: has_more ? c(items[items.length - 1]) : null,
    };
  },
}));

const actor = { actorId: 'actor-1', roleRows: [] };
const classSubject = (id: string, classId: string | null, hasClass = true) => ({
  id,
  subject_id: 'sub-1',
  subjects: { name: 'Maths' },
  class_sections: {
    class_id: classId,
    classes: hasClass ? { name: 'Form 1', academic_year_id: 'ay-1' } : null,
  },
});

describe('assessment-assignments-read.helper', () => {
  let prisma: {
    class_subjects: { findMany: jest.Mock };
    terms: { findMany: jest.Mock; findFirst: jest.Mock };
  };
  beforeEach(() => {
    jest.clearAllMocks();
    prisma = staffedAt(
      {
        class_subjects: { findMany: jest.fn() },
        terms: { findMany: jest.fn(), findFirst: jest.fn() },
      },
      'org-1',
    );
  });

  describe('listMyAssignments', () => {
    it('scopes the query by tenant, teacher and school and maps terms per cohort year', async () => {
      prisma.class_subjects.findMany.mockResolvedValue([
        classSubject('cs-1', 'cl-1'),
        classSubject('cs-2', 'cl-2'),
      ]);
      prisma.terms.findMany.mockResolvedValue([
        { id: 't1', name: 'Term 1', academic_year_id: 'ay-1' },
        { id: 't9', name: 'Other', academic_year_id: 'ay-9' },
      ]);
      const out = await listMyAssignments(
        prisma as never,
        { organization_id: 'org-1', limit: 1, cursor: 'c0' } as never,
        undefined,
        'tenant-1',
        actor,
      );
      expect(persistence.assertSchoolInTenant).toHaveBeenCalledWith(
        prisma,
        'tenant-1',
        'org-1',
        undefined,
      );
      const where = prisma.class_subjects.findMany.mock.calls[0][0];
      expect(where.where).toMatchObject({
        tenant_id: 'tenant-1',
        teacher_id: 'actor-1',
        id: { gt: 'c0' },
        class_sections: {
          tenant_id: 'tenant-1',
          classes: { organization_id: 'org-1', tenant_id: 'tenant-1' },
        },
      });
      expect(where.take).toBe(2);
      expect(prisma.terms.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: 'tenant-1',
        academic_year_id: { in: ['ay-1'] },
        retired_at: null,
      });
      expect(out.has_more).toBe(true);
      expect(out.next_cursor).toBe('cs-1');
      expect(out.items).toEqual([
        {
          assignment_id: 'cs-1',
          subject_id: 'sub-1',
          subject_name: 'Maths',
          cohort_id: 'cl-1',
          cohort_name: 'Form 1',
          periods: [{ id: 't1', name: 'Term 1' }],
        },
      ]);
    });

    it('skips term lookup when there are no rows and drops rows without a cohort', async () => {
      prisma.class_subjects.findMany.mockResolvedValue([]);
      const empty = await listMyAssignments(
        prisma as never,
        { organization_id: 'org-1' } as never,
        undefined,
        'tenant-1',
        actor,
      );
      expect(empty.items).toEqual([]);
      expect(prisma.terms.findMany).not.toHaveBeenCalled();
      expect(prisma.class_subjects.findMany.mock.calls[0][0].take).toBe(26);

      prisma.class_subjects.findMany.mockResolvedValue([
        classSubject('cs-1', null),
        classSubject('cs-2', 'cl-2', false),
      ]);
      const dropped = await listMyAssignments(
        prisma as never,
        { organization_id: 'org-1' } as never,
        undefined,
        'tenant-1',
        actor,
      );
      expect(dropped.items).toEqual([]);
    });
  });

  describe('listAssignmentHolders', () => {
    const query = {
      organization_id: 'org-1',
      cohort_id: 'cl-1',
      subject_id: 'sub-1',
      period_id: 'p-1',
    };

    it('rejects a non-school-wide reader without a live assignment', async () => {
      (readActor.isSchoolWideReader as jest.Mock).mockReturnValue(false);
      (structure.hasLiveSubjectCohortAssignment as jest.Mock).mockResolvedValue(
        false,
      );
      await expect(
        listAssignmentHolders(
          prisma as never,
          query as never,
          undefined,
          'tenant-1',
          actor,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(structure.hasLiveSubjectCohortAssignment).toHaveBeenCalledWith(
        prisma,
        'tenant-1',
        'actor-1',
        'cl-1',
        'sub-1',
        'org-1',
        'p-1',
      );
      expect(prisma.terms.findFirst).not.toHaveBeenCalled();
    });

    it('rejects when the period is not in the tenant', async () => {
      (readActor.isSchoolWideReader as jest.Mock).mockReturnValue(true);
      prisma.terms.findFirst.mockResolvedValue(null);
      await expect(
        listAssignmentHolders(
          prisma as never,
          query as never,
          undefined,
          'tenant-1',
          actor,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.terms.findFirst).toHaveBeenCalledWith({
        where: { id: 'p-1', tenant_id: 'tenant-1' },
        select: { academic_year_id: true },
      });
    });

    it('lists distinct holders with display names for an assigned definer', async () => {
      (readActor.isSchoolWideReader as jest.Mock).mockReturnValue(false);
      (structure.hasLiveSubjectCohortAssignment as jest.Mock).mockResolvedValue(
        true,
      );
      prisma.terms.findFirst.mockResolvedValue({ academic_year_id: 'ay-1' });
      prisma.class_subjects.findMany.mockResolvedValue([
        {
          id: 'a',
          teacher_id: 't1',
          users: { first_name: 'Ann', last_name: 'Lee', preferred_name: null },
        },
        { id: 'b', teacher_id: 't1', users: null },
        {
          id: 'c',
          teacher_id: 't2',
          users: {
            first_name: 'Bo',
            last_name: 'X',
            preferred_name: ' Bobby ',
          },
        },
        { id: 'd', teacher_id: 't3', users: null },
        { id: 'e', teacher_id: null, users: null },
      ]);
      const out = await listAssignmentHolders(
        prisma as never,
        { ...query, cursor: 'z', limit: 10 } as never,
        undefined,
        'tenant-1',
        actor,
      );
      const call = prisma.class_subjects.findMany.mock.calls[0][0];
      expect(call.where).toMatchObject({
        tenant_id: 'tenant-1',
        subject_id: 'sub-1',
        id: { gt: 'z' },
        class_sections: {
          class_id: 'cl-1',
          classes: {
            organization_id: 'org-1',
            tenant_id: 'tenant-1',
            academic_year_id: 'ay-1',
          },
        },
      });
      expect(out.items).toEqual([
        { actor_id: 't1', display_name: 'Ann Lee' },
        { actor_id: 't2', display_name: 'Bobby' },
        { actor_id: 't3', display_name: 'Unnamed staff member' },
      ]);
    });

    it('skips the assignment check for school-wide readers', async () => {
      (readActor.isSchoolWideReader as jest.Mock).mockReturnValue(true);
      prisma.terms.findFirst.mockResolvedValue({ academic_year_id: 'ay-1' });
      prisma.class_subjects.findMany.mockResolvedValue([]);
      const out = await listAssignmentHolders(
        prisma as never,
        query as never,
        undefined,
        'tenant-1',
        actor,
      );
      expect(structure.hasLiveSubjectCohortAssignment).not.toHaveBeenCalled();
      expect(out.items).toEqual([]);
    });
  });
});
