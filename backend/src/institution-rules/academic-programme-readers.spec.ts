import {
  listProgrammeDrafts,
  listProgrammes,
  requireOfferableProgramme,
} from './academic-programme-read.helper';
import { assertUniversityProgrammeInLeaf } from './institution-rules-programme.helper';
import {
  DEPT_A,
  DEPT_B,
  LEGACY,
  SCHOOL_A,
  SCHOOL_B,
  SCHOOL_C,
  T1,
  T2,
  programmeDb,
  refusalOf,
  type Row,
} from './academic-programme.spec-helper';

const NEW = 'e0000000-0000-4000-8000-000000000002';
const AT = new Date('2026-06-01T00:00:00Z');
const scopeA = { tenantId: T1, organizationId: SCHOOL_A };

const content = (id: string, over: Row = {}): Row => ({
  id,
  tenant_id: T1,
  organization_id: SCHOOL_A,
  programme_id: LEGACY,
  department_id: DEPT_A,
  code: 'BSC-LEG',
  name: id,
  program_type: 'degree',
  duration_years: '4.0',
  total_credits: 480,
  description: null,
  requirements: null,
  is_offered: true,
  effective_from: new Date('2026-01-01T00:00:00Z'),
  base_version: 0,
  created_at: new Date('2026-01-01T00:00:00Z'),
  ...over,
});

const version = (no: number, draftId: string, over: Row = {}): Row => ({
  id: `v-${draftId}`,
  tenant_id: T1,
  organization_id: SCHOOL_A,
  programme_id: LEGACY,
  version_no: no,
  draft_id: draftId,
  effective_from: new Date('2026-01-01T00:00:00Z'),
  ...over,
});

const future = { effective_from: new Date('2027-01-01T00:00:00Z') };

/** Published v1, a published v2 not yet in force, and a newer draft. */
const seeded = () =>
  programmeDb({
    academic_programme_drafts: [
      content('in-force'),
      content('next-year', future),
      content('just-drafted', { created_at: new Date('2026-05-30T00:00:00Z') }),
    ],
    academic_programme_versions: [
      version(1, 'in-force'),
      version(2, 'next-year', future),
    ],
  });

type Db = Awaited<ReturnType<typeof programmeDb>>;

const named = async (db: Db, at = AT) =>
  (await listProgrammes(db.prisma, scopeA, { limit: 25 }, at)).items.map(
    (p) => [p.name, p.version_no],
  );

const curriculum = (db: Db, programmeId: string, at = AT) =>
  assertUniversityProgrammeInLeaf(
    db.prisma,
    { tenantId: T1, organizationId: SCHOOL_A, userId: 'u' },
    programmeId,
    at,
  );

describe('STRUCT-PROG-003 readers use the version in force', () => {
  it('takes neither the draft nor the newest version', async () => {
    const db = await seeded();
    expect(await named(db)).toEqual([['in-force', 1]]);
    expect(await named(db, new Date('2027-06-01T00:00:00Z'))).toEqual([
      ['next-year', 2],
    ]);
  });

  it('reads a programme with no published version exactly as before', async () => {
    const db = await programmeDb({
      academic_programme_drafts: [content('just-drafted')],
    });
    expect(await named(db)).toEqual([['Legacy programme', null]]);
    await expect(curriculum(db, LEGACY)).resolves.toBeUndefined();
  });

  it('shows no version for, and refuses curriculum rules on, a programme not yet in force', async () => {
    const db = await programmeDb({
      academic_programme_drafts: [content('next-year', future)],
      academic_programme_versions: [version(1, 'next-year', future)],
    });
    expect(await named(db)).toEqual([['Legacy programme', null]]);
    await expect(curriculum(db, LEGACY)).rejects.toThrow('Programme not found');
    await expect(
      curriculum(db, LEGACY, new Date('2027-06-01T00:00:00Z')),
    ).resolves.toBeUndefined();
  });

  it('gives the curriculum reader nothing for a draft alone', async () => {
    const db = await programmeDb({
      academic_programme_drafts: [
        content('just-drafted', { programme_id: NEW }),
      ],
    });
    await expect(curriculum(db, NEW)).rejects.toThrow('Programme not found');
  });

  it('pages the programmes of one school only', async () => {
    const db = await seeded();
    db.data.academic_programs.push(
      { id: NEW, tenant_id: T1, department_id: DEPT_A, is_active: true },
      { id: 'f-other', tenant_id: T1, department_id: DEPT_B, is_active: true },
    );
    const first = await listProgrammes(db.prisma, scopeA, { limit: 1 }, AT);
    expect(first.items.map((p) => p.id)).toEqual([LEGACY]);
    const second = await listProgrammes(
      db.prisma,
      scopeA,
      { limit: 1, cursor: first.next_cursor! },
      AT,
    );
    expect(second.items.map((p) => p.id)).toEqual([NEW]);
    expect(second.next_cursor).toBeNull();
  });

  it('lists a school drafts with their publications', async () => {
    const db = await seeded();
    const page = await listProgrammeDrafts(db.prisma, scopeA, {});
    expect(
      page.items.map((d) => [d.name, d.published_version_no]).sort(),
    ).toEqual([
      ['in-force', 1],
      ['just-drafted', null],
      ['next-year', 2],
    ]);
    const other = await listProgrammeDrafts(
      db.prisma,
      { tenantId: T1, organizationId: SCHOOL_B },
      {},
    );
    expect(other.items).toEqual([]);
  });

  it('pages the drafts without repeating or losing one', async () => {
    const ids = [1, 2, 3].map((n) => `00000000-0000-4000-8000-00000000000${n}`);
    const db = await programmeDb({
      academic_programme_drafts: ids.map((id) => content(id)),
    });
    const first = await listProgrammeDrafts(db.prisma, scopeA, { limit: 2 });
    expect(first.items.map((d) => d.id)).toEqual(ids.slice(0, 2));
    const rest = await listProgrammeDrafts(db.prisma, scopeA, {
      limit: 2,
      cursor: first.next_cursor!,
    });
    expect(rest.items.map((d) => d.id)).toEqual(ids.slice(2));
    expect(rest.next_cursor).toBeNull();
  });
});

describe('STRUCT-PROG-004 lookup for a new tertiary programme version', () => {
  const lookup = (db: Db, over: object = {}, at = AT) =>
    requireOfferableProgramme(
      db.prisma,
      { ...scopeA, programmeId: LEGACY, ...over },
      at,
    );

  it('returns the version in force, not the newest or a draft', async () => {
    expect(await lookup(await seeded())).toEqual({
      academic_program_id: LEGACY,
      version_no: 1,
      code: 'BSC-LEG',
      name: 'in-force',
    });
  });

  it.each([
    ['another school', { organizationId: SCHOOL_B }],
    ['another tenant', { tenantId: T2, organizationId: SCHOOL_C }],
    ['another tenant naming this school', { tenantId: T2 }],
    ['an unknown id', { programmeId: NEW }],
  ])('refuses %s', async (_name, over) => {
    expect(await refusalOf(lookup(await seeded(), over))).toBe(
      '404 ACADEMIC_PROGRAMME_NOT_FOUND',
    );
  });

  it('refuses an unpublished programme, drafted or not yet in force', async () => {
    const drafted = await programmeDb({
      academic_programme_drafts: [content('just-drafted')],
    });
    expect(await refusalOf(lookup(drafted))).toBe(
      '422 ACADEMIC_PROGRAMME_NOT_PUBLISHED',
    );
    expect(
      await refusalOf(
        lookup(await seeded(), {}, new Date('2025-06-01T00:00:00Z')),
      ),
    ).toBe('422 ACADEMIC_PROGRAMME_NOT_PUBLISHED');
  });

  it('refuses a programme whose version in force is not offered', async () => {
    const db = await seeded();
    db.data.academic_programme_drafts[0].is_offered = false;
    expect(await refusalOf(lookup(db))).toBe(
      '422 ACADEMIC_PROGRAMME_NOT_OFFERED',
    );
  });
});
