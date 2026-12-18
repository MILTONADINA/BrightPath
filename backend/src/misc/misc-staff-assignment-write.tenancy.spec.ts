// INV-TENANCY-001: the class-teacher write names the tenant on the update
// itself, so a section id from another tenant is never re-assigned, even past
// the read before it. (The granted-school predicate stays on that read: the
// triage file cites a later line of this helper by position.)
import { scopedRowStore } from '../common/testing/scoped-row-store.spec-helper';
import { assignExactClassTeacher } from './misc-staff-assignment-write.helper';

const SCHOOL_SCOPE = { tenantWide: false, organizationIds: ['school-a'] };

function prismaWith(sectionTenant: string, sectionSchool: string) {
  const sections = scopedRowStore('class_sections', [
    {
      id: 'S1',
      tenant_id: sectionTenant,
      class_teacher_id: null,
      classes: { organization_id: sectionSchool },
      programs: null,
    },
  ]);
  // The read before the write is scoped too; it is stubbed to "found" so the
  // spec proves the write's OWN predicate, not the read's.
  sections.findFirst.mockResolvedValue({ id: 'S1' });
  const prisma = {
    staff: { findFirst: jest.fn(() => Promise.resolve({ id: 'T1' })) },
    class_sections: sections,
  };
  return { sections, prisma: prisma as never };
}

const dto = { teacherId: 'user-t', classSectionId: 'S1' } as never;

describe('assignExactClassTeacher write predicate (INV-TENANCY-001)', () => {
  it('assigns the teacher to a section of the caller tenant and school', async () => {
    const { sections, prisma } = prismaWith('tenant-a', 'school-a');
    await expect(
      assignExactClassTeacher(prisma, 'tenant-a', SCHOOL_SCOPE, dto),
    ).resolves.toEqual({ id: 'S1' });
    expect(sections.update.mock.calls[0][0].where).toEqual({
      id: 'S1',
      tenant_id: 'tenant-a',
    });
    expect(sections.rows[0].class_teacher_id).toBe('T1');
  });

  it('never re-assigns another tenant section with the same id', async () => {
    const { sections, prisma } = prismaWith('tenant-b', 'school-a');
    await expect(
      assignExactClassTeacher(prisma, 'tenant-a', SCHOOL_SCOPE, dto),
    ).rejects.toMatchObject({ code: 'P2025' });
    expect(sections.rows[0].class_teacher_id).toBeNull();
  });
});
