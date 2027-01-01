import { Prisma } from '@prisma/client';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { NoAcademicProgrammeApprovers } from './academic-programme.ports';
import { AcademicProgrammeService } from './academic-programme.service';
import {
  APPROVER,
  DEPT_A,
  DEPT_B,
  DEPT_C,
  DRAFTER,
  LEGACY,
  SCHOOL_A,
  SCHOOL_B,
  SCHOOL_C,
  T1,
  T2,
  draftDto,
  programmeDb,
  refusalOf,
} from './academic-programme.spec-helper';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));

const audit = writeAuditWithFact as jest.Mock;
const drafter = { userId: DRAFTER, tenantId: T1 };
const approver = { userId: APPROVER, tenantId: T1 };

// The drafter is named too, so only the never-your-own-draft rule stops them.
const namedInA = {
  isNamedApprover: jest.fn(
    async (schoolId: string, family: string, personId: string) =>
      schoolId === SCHOOL_A &&
      family === 'institution.programme' &&
      [APPROVER, DRAFTER].includes(personId),
  ),
};

async function setup() {
  const db = await programmeDb();
  return {
    ...db,
    service: new AcademicProgrammeService(db.prisma, namedInA),
  };
}

type Setup = Awaited<ReturnType<typeof setup>>;

/** The live grant read has its own route tests (J084). */
const granted = () => Promise.resolve();

const draft = (s: Setup, over: object = {}, key = 'd-1') =>
  s.service.draft(drafter, draftDto(over), key, granted);

const publish = (
  s: Setup,
  draftId: string,
  key = 'p-1',
  actor = approver,
  organization_id = SCHOOL_A,
) => s.service.publish(actor, draftId, { organization_id }, key, granted);

beforeEach(() => audit.mockClear());

describe('STRUCT-PROG-001 draft', () => {
  it('records a draft and no academic_programs row', async () => {
    const s = await setup();
    const row = await draft(s);
    expect(row).toMatchObject({
      organization_id: SCHOOL_A,
      drafted_by: DRAFTER,
      code: 'BSC-CS',
    });
    expect(row.programme_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(s.data.academic_programs).toHaveLength(1);
    expect(audit).toHaveBeenCalledTimes(1);
  });

  it('applies a replayed write once and refuses the key for anything else', async () => {
    const s = await setup();
    const first = await draft(s);
    expect((await draft(s)).id).toBe(first.id);
    expect(s.data.academic_programme_drafts).toHaveLength(1);
    expect(await refusalOf(draft(s, { name: 'Other' }))).toBe(
      '409 ACADEMIC_PROGRAMME_KEY_REUSED',
    );
    expect(
      await refusalOf(s.service.draft(approver, draftDto(), 'd-1', granted)),
    ).toBe('409 ACADEMIC_PROGRAMME_KEY_REUSED');
  });

  it.each([DEPT_B, DEPT_C])(
    'refuses a department of another school or tenant (%s)',
    async (department_id) => {
      const s = await setup();
      expect(await refusalOf(draft(s, { department_id }))).toBe(
        '404 ACADEMIC_PROGRAMME_DEPARTMENT_NOT_FOUND',
      );
      expect(s.data.academic_programme_drafts).toHaveLength(0);
    },
  );

  it('refuses a programme_id that is not a programme of this school', async () => {
    const s = await setup();
    const over = {
      organization_id: SCHOOL_B,
      department_id: DEPT_B,
      programme_id: LEGACY,
      code: 'BSC-LEG',
    };
    expect(await refusalOf(draft(s, over))).toBe(
      '404 ACADEMIC_PROGRAMME_NOT_FOUND',
    );
    expect(
      await refusalOf(
        s.service.draft(
          { userId: DRAFTER, tenantId: T2 },
          draftDto({
            organization_id: SCHOOL_C,
            department_id: DEPT_C,
            programme_id: LEGACY,
            code: 'BSC-LEG',
          }),
          'd-2',
          granted,
        ),
      ),
    ).toBe('404 ACADEMIC_PROGRAMME_NOT_FOUND');
  });

  it('refuses another code or department for an existing programme', async () => {
    const s = await setup();
    s.data.academic_departments.push({
      id: 'dept-a2',
      tenant_id: T1,
      faculty_id: 'fa',
    });
    const legacy = { programme_id: LEGACY, code: 'BSC-LEG' };
    expect(await refusalOf(draft(s, { ...legacy, code: 'NEW' }))).toBe(
      '409 ACADEMIC_PROGRAMME_IDENTITY_CHANGE_REFUSED',
    );
    expect(
      await refusalOf(draft(s, { ...legacy, department_id: 'dept-a2' })),
    ).toBe('409 ACADEMIC_PROGRAMME_IDENTITY_CHANGE_REFUSED');
  });

  it('refuses a new programme with a code the institution uses', async () => {
    const s = await setup();
    expect(await refusalOf(draft(s, { code: 'BSC-LEG' }))).toBe(
      '409 ACADEMIC_PROGRAMME_CODE_TAKEN',
    );
  });
});

describe('STRUCT-PROG-002 publish and supersede', () => {
  it('creates the programme record under the drafted id, inventing nothing', async () => {
    const s = await setup();
    const made = await draft(s);
    const version = await publish(s, made.id);
    expect(version).toMatchObject({
      academic_program_id: made.programme_id,
      version_no: 1,
    });
    expect(s.data.academic_programs[1]).toMatchObject({
      id: made.programme_id,
      tenant_id: T1,
      department_id: DEPT_A,
      code: 'BSC-CS',
      name: 'Computer Science',
      is_active: true,
      coordinator_id: null,
      accreditation_status: null,
      accreditation_body: null,
    });
    expect(s.data.academic_programme_versions[0]).toMatchObject({
      tenant_id: T1,
      organization_id: SCHOOL_A,
      drafted_by: DRAFTER,
      published_by: APPROVER,
    });
    expect(audit).toHaveBeenCalledTimes(2);
  });

  it('never lets the drafter publish', async () => {
    const s = await setup();
    const made = await draft(s);
    expect(await refusalOf(publish(s, made.id, 'p-1', drafter))).toBe(
      '403 ACADEMIC_PROGRAMME_SELF_PUBLISH_REFUSED',
    );
    expect(s.data.academic_programme_versions).toHaveLength(0);
  });

  it('refuses a person nobody named, and everyone by default', async () => {
    const s = await setup();
    const made = await draft(s);
    const stranger = { userId: 'someone-else', tenantId: T1 };
    expect(await refusalOf(publish(s, made.id, 'p-1', stranger))).toBe(
      '403 ACADEMIC_PROGRAMME_APPROVER_REQUIRED',
    );
    const unbound = new AcademicProgrammeService(
      s.prisma,
      new NoAcademicProgrammeApprovers(),
    );
    expect(
      await refusalOf(
        unbound.publish(
          approver,
          made.id,
          { organization_id: SCHOOL_A },
          'p-1',
          granted,
        ),
      ),
    ).toBe('403 ACADEMIC_PROGRAMME_APPROVER_REQUIRED');
    expect(s.data.academic_programs).toHaveLength(1);
  });

  it('does not find a draft of another school or tenant', async () => {
    const s = await setup();
    const made = await draft(s);
    expect(
      await refusalOf(publish(s, made.id, 'p-1', approver, SCHOOL_B)),
    ).toBe('404 ACADEMIC_PROGRAMME_DRAFT_NOT_FOUND');
    expect(
      await refusalOf(
        publish(s, made.id, 'p-1', { userId: APPROVER, tenantId: T2 }),
      ),
    ).toBe('404 ACADEMIC_PROGRAMME_DRAFT_NOT_FOUND');
  });

  it('supersedes by a higher version and never edits the record or a version', async () => {
    const s = await setup();
    const first = await draft(s);
    await publish(s, first.id);
    const before = { ...s.data.academic_programs[1] };
    const v1 = { ...s.data.academic_programme_versions[0] };
    const second = await draft(
      s,
      {
        programme_id: first.programme_id,
        name: 'Computing',
        base_version: 1,
      },
      'd-2',
    );
    expect((await publish(s, second.id, 'p-2')).version_no).toBe(2);
    expect(s.data.academic_programs[1]).toEqual(before);
    expect(s.data.academic_programs).toHaveLength(2);
    expect(s.data.academic_programme_versions[0]).toEqual(v1);
  });

  it('refuses a stale base, a second publication and a reused key', async () => {
    const s = await setup();
    const a = await draft(s, { programme_id: LEGACY, code: 'BSC-LEG' }, 'a');
    const b = await draft(
      s,
      { programme_id: LEGACY, code: 'BSC-LEG', name: 'B' },
      'b',
    );
    const done = await publish(s, a.id, 'p-a');
    expect(await refusalOf(publish(s, b.id, 'p-b'))).toBe(
      '409 ACADEMIC_PROGRAMME_STALE_BASE',
    );
    expect(await publish(s, a.id, 'p-a')).toEqual(done);
    expect(await refusalOf(publish(s, a.id, 'p-again'))).toBe(
      '409 ACADEMIC_PROGRAMME_ALREADY_PUBLISHED',
    );
    expect(await refusalOf(publish(s, b.id, 'p-a'))).toBe(
      '409 ACADEMIC_PROGRAMME_KEY_REUSED',
    );
    expect(s.data.academic_programme_versions).toHaveLength(1);
  });

  it('adopts an existing programme without touching its row, only when effective', async () => {
    const s = await setup();
    const before = { ...s.data.academic_programs[0] };
    const legacy = { programme_id: LEGACY, code: 'BSC-LEG' };
    const later = await draft(
      s,
      { ...legacy, effective_from: '2099-01-01T00:00:00Z' },
      'later',
    );
    expect(await refusalOf(publish(s, later.id, 'p-later'))).toBe(
      '422 ACADEMIC_PROGRAMME_FIRST_VERSION_NOT_EFFECTIVE',
    );
    const now = await draft(s, { ...legacy, name: 'Renamed' }, 'now');
    expect((await publish(s, now.id, 'p-now')).version_no).toBe(1);
    expect(s.data.academic_programs).toEqual([before]);
  });

  it('rechecks the department and the code when the record is created', async () => {
    const moved = await setup();
    const m = await draft(moved);
    moved.data.academic_departments[0].faculty_id = 'fb';
    expect(await refusalOf(publish(moved, m.id))).toBe(
      '404 ACADEMIC_PROGRAMME_DEPARTMENT_NOT_FOUND',
    );
    const taken = await setup();
    const t = await draft(taken);
    taken.data.academic_programs.push({
      id: 'x',
      tenant_id: T1,
      department_id: DEPT_B,
      code: 'BSC-CS',
    });
    expect(await refusalOf(publish(taken, t.id))).toBe(
      '409 ACADEMIC_PROGRAMME_CODE_TAKEN',
    );
  });

  it('refuses a publication whose programme no longer matches the draft', async () => {
    const s = await setup();
    const made = await draft(s, { programme_id: LEGACY, code: 'BSC-LEG' });
    s.data.academic_programs[0].code = 'BSC-OTHER';
    expect(await refusalOf(publish(s, made.id))).toBe(
      '409 ACADEMIC_PROGRAMME_IDENTITY_CHANGE_REFUSED',
    );
    expect(s.data.academic_programme_versions).toHaveLength(0);
  });

  it('gives the loser of a concurrent write a stable conflict', async () => {
    const s = await setup();
    const made = await draft(s);
    const clash = new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'spec',
    });
    s.tables.academic_programme_versions.create.mockRejectedValueOnce(clash);
    expect(await refusalOf(publish(s, made.id))).toBe(
      '409 ACADEMIC_PROGRAMME_CHANGED_CONCURRENTLY',
    );
  });
});
