import { Prisma } from '@prisma/client';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { NoSubjectCatalogueApprovers } from './subject-catalogue.ports';
import { SubjectCatalogueService } from './subject-catalogue.service';
import { loadAllCoreSubjectCodes } from './billing-subject-catalog.helper';
import {
  APPROVER,
  DRAFTER,
  GRADE,
  SCHOOL_A,
  SCHOOL_B,
  T1,
  T2,
  catalogueDb,
} from './subject-catalogue.spec-helper';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));

const audit = writeAuditWithFact as jest.Mock;

const drafter = {
  userId: DRAFTER,
  tenantId: T1,
  authorize: () => Promise.resolve(),
};
const approver = {
  userId: APPROVER,
  tenantId: T1,
  authorize: () => Promise.resolve(),
};

const namedInA = {
  isNamedApprover: jest.fn(
    async (schoolId: string, family: string, personId: string) =>
      schoolId === SCHOOL_A &&
      family === 'academic.subject_catalogue' &&
      personId === APPROVER,
  ),
};

const draftDto = (over: object = {}) => ({
  organization_id: SCHOOL_A,
  subject_code: 'MATH',
  is_core: true,
  base_version: 0,
  reason: 'Curriculum meeting minute',
  grade_level_id: GRADE,
  effective_from: '2026-01-05',
  ...over,
});

const code = async (work: Promise<unknown>) => {
  try {
    await work;
    return 'no refusal';
  } catch (error) {
    const { response, status } = error as {
      response?: { code?: string };
      status?: number;
    };
    return `${status} ${response?.code}`;
  }
};

async function setup(seed: Parameters<typeof catalogueDb>[0] = {}) {
  const db = await catalogueDb(seed);
  return {
    ...db,
    service: new SubjectCatalogueService(db.prisma, namedInA),
  };
}

async function publishOne(
  service: SubjectCatalogueService,
  over: object,
  key: string,
) {
  const draft = await service.draft(drafter, draftDto(over), `${key}-d`);
  return service.publish(
    approver,
    draft.id,
    { organization_id: SCHOOL_A },
    `${key}-p`,
  );
}

const core = async (
  db: Awaited<ReturnType<typeof catalogueDb>>,
  school: string,
) =>
  (
    await loadAllCoreSubjectCodes(db.prisma, T1, school, {
      gradeLevelId: GRADE,
    })
  )
    .map((s) => s.subject_code)
    .sort();

describe('STRUCT-SUBJ-002 draft, publish, supersede', () => {
  it('publishes version 1, supersedes with version 2 and leaves version 1 as it was', async () => {
    const { service, data } = await setup();
    const first = await publishOne(service, {}, 'k1');
    const before = { ...data.subject_catalogue_versions[0] };
    const second = await publishOne(
      service,
      { is_core: false, base_version: 1 },
      'k2',
    );
    expect([first.version, second.version]).toEqual([1, 2]);
    expect(data.subject_catalogue_versions[0]).toEqual(before);
    expect(data.subject_catalogue_versions).toHaveLength(2);
    expect(audit.mock.calls.map(([, entry]) => entry.data.action)).toEqual(
      expect.arrayContaining([
        'subject_catalogue.drafted',
        'subject_catalogue.published',
      ]),
    );
  });

  it('refuses the drafter as publisher', async () => {
    const { service, data, prisma } = await setup();
    const draft = await service.draft(drafter, draftDto(), 'k');
    const everyoneNamed = new SubjectCatalogueService(prisma, {
      isNamedApprover: async () => true,
    });
    expect(
      await code(
        everyoneNamed.publish(
          drafter,
          draft.id,
          { organization_id: SCHOOL_A },
          'p',
        ),
      ),
    ).toBe('403 SUBJECT_CATALOGUE_SELF_PUBLISH_REFUSED');
    expect(data.subject_catalogue_versions).toHaveLength(0);
  });

  it('refuses a person nobody named, with the invite prompt, and the default port names nobody', async () => {
    const { service, data, prisma } = await setup();
    const draft = await service.draft(drafter, draftDto(), 'k');
    const closed = new SubjectCatalogueService(
      prisma,
      new NoSubjectCatalogueApprovers(),
    );
    await expect(
      closed.publish(approver, draft.id, { organization_id: SCHOOL_A }, 'p'),
    ).rejects.toMatchObject({
      status: 403,
      response: {
        code: 'SUBJECT_CATALOGUE_APPROVER_REQUIRED',
        message: expect.stringContaining('Invite'),
      },
    });
    expect(data.subject_catalogue_versions).toHaveLength(0);
  });

  it('refuses a draft based on a version that is no longer current', async () => {
    const { service } = await setup();
    const stale = await service.draft(
      drafter,
      draftDto({ reason: 'Earlier decision' }),
      'stale',
    );
    await publishOne(service, {}, 'k1');
    expect(
      await code(
        service.publish(
          approver,
          stale.id,
          { organization_id: SCHOOL_A },
          'late',
        ),
      ),
    ).toBe('409 SUBJECT_CATALOGUE_STALE_BASE');
  });

  it('applies a replayed publication once and refuses a second key', async () => {
    const { service, data } = await setup();
    const draft = await service.draft(drafter, draftDto(), 'k');
    const body = { organization_id: SCHOOL_A };
    const first = await service.publish(approver, draft.id, body, 'p');
    const again = await service.publish(approver, draft.id, body, 'p');
    expect(again).toEqual(first);
    expect(data.subject_catalogue_versions).toHaveLength(1);
    expect(await code(service.publish(approver, draft.id, body, 'other'))).toBe(
      '409 SUBJECT_CATALOGUE_ALREADY_PUBLISHED',
    );
  });

  it('refuses a publication key already used for another draft', async () => {
    const { service } = await setup();
    await publishOne(service, {}, 'k1');
    const other = await service.draft(
      drafter,
      draftDto({ subject_code: 'ENG' }),
      'k2',
    );
    expect(
      await code(
        service.publish(
          approver,
          other.id,
          { organization_id: SCHOOL_A },
          'k1-p',
        ),
      ),
    ).toBe('409 SUBJECT_CATALOGUE_KEY_REUSED');
  });
});

describe('STRUCT-SUBJ-001 drafts', () => {
  it('applies a replayed draft once and refuses the key with other content', async () => {
    const { service, data } = await setup();
    const first = await service.draft(drafter, draftDto(), 'k');
    expect(await service.draft(drafter, draftDto(), 'k')).toEqual(first);
    expect(data.subject_catalogue_drafts).toHaveLength(1);
    expect(
      await code(service.draft(drafter, draftDto({ is_core: false }), 'k')),
    ).toBe('409 SUBJECT_CATALOGUE_KEY_REUSED');
  });

  it('answers a request with the draft it was first answered with, whatever was drafted since', async () => {
    const { service, data } = await setup();
    const colleague = { ...drafter, userId: APPROVER };
    const first = await service.draft(drafter, draftDto(), 'k1');
    // Same content, fresh key: the open draft is returned, and k2 is bound to it.
    expect(await service.draft(drafter, draftDto(), 'k2')).toEqual(first);
    const correction = await service.draft(
      colleague,
      draftDto({ is_core: false }),
      'k3',
    );
    expect(correction.id).not.toBe(first.id);
    for (const key of ['k1', 'k2'])
      expect(await service.draft(drafter, draftDto(), key)).toEqual(first);
    expect(data.subject_catalogue_drafts).toHaveLength(2);
    expect(
      data.subject_catalogue_draft_intents.map((row) => [
        row.intent_id,
        row.draft_id,
      ]),
    ).toEqual([
      ['k1', first.id],
      ['k2', first.id],
      ['k3', correction.id],
    ]);
  });

  it.each([
    ['other content', drafter, { is_core: false }],
    ['another subject', drafter, { subject_code: 'ENG' }],
    ['another author', { ...drafter, userId: APPROVER }, {}],
  ])(
    'refuses a key bound to a returned draft for %s, with no effect',
    async (_case, actor, over) => {
      const { service, data } = await setup();
      await service.draft(drafter, draftDto(), 'k1');
      await service.draft(drafter, draftDto(), 'k2');
      await expect(
        service.draft(actor, draftDto(over), 'k2'),
      ).rejects.toMatchObject({
        response: { code: 'SUBJECT_CATALOGUE_KEY_REUSED' },
        provenNoEffect: true,
      });
      expect(data.subject_catalogue_drafts).toHaveLength(1);
      expect(data.subject_catalogue_draft_intents).toHaveLength(2);
    },
  );

  it('still answers a draft made before its key was kept separately', async () => {
    const { service, data } = await setup();
    const first = await service.draft(drafter, draftDto(), 'k1');
    data.subject_catalogue_draft_intents.length = 0;
    await service.draft(
      { ...drafter, userId: APPROVER },
      draftDto({ is_core: false }),
      'k2',
    );
    expect(await service.draft(drafter, draftDto(), 'k1')).toEqual(first);
    expect(data.subject_catalogue_drafts).toHaveLength(2);
  });

  it.each([['NOPE'], ['OLD'], ['ART']])(
    'refuses the unknown, inactive or foreign-tenant subject %s',
    async (subject_code) => {
      const { service } = await setup();
      expect(
        await code(service.draft(drafter, draftDto({ subject_code }), 'k')),
      ).toBe('422 SUBJECT_CATALOGUE_SUBJECT_UNKNOWN');
    },
  );

  it('marks only known pre-write refusals as effect-free', async () => {
    const { service, tables } = await setup();
    await expect(
      service.draft(drafter, draftDto({ subject_code: 'OLD' }), 'idem-1'),
    ).rejects.toMatchObject({ provenNoEffect: true });
    const failure = new Error('lost answer');
    tables.subject_catalogue_drafts.create.mockRejectedValueOnce(failure);
    await expect(service.draft(drafter, draftDto(), 'idem-1')).rejects.toBe(
      failure,
    );
    expect(failure).not.toHaveProperty('provenNoEffect');
  });

  it('refuses a school outside the tenant', async () => {
    const { service } = await setup({
      organizations: [{ id: SCHOOL_A, tenant_id: T2, type: 'school' }],
    });
    expect(await code(service.draft(drafter, draftDto(), 'k'))).toBe(
      '404 SUBJECT_CATALOGUE_SCHOOL_NOT_FOUND',
    );
  });
});

describe('STRUCT-SUBJ-004 isolation and paging', () => {
  const foreignDraft = (over: object) => ({
    id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
    tenant_id: T1,
    organization_id: SCHOOL_B,
    subject_code: 'MATH',
    is_core: true,
    base_version: 0,
    drafted_by: DRAFTER,
    intent_id: 'x',
    created_at: new Date(0),
    ...over,
  });

  it.each([
    ['another school', {}],
    ['another tenant', { tenant_id: T2, organization_id: SCHOOL_A }],
  ])('does not publish a draft of %s', async (_label, over) => {
    const { service, data } = await setup({
      subject_catalogue_drafts: [foreignDraft(over)],
    });
    expect(
      await code(
        service.publish(
          approver,
          foreignDraft(over).id,
          { organization_id: SCHOOL_A },
          'p',
        ),
      ),
    ).toBe('404 SUBJECT_CATALOGUE_DRAFT_NOT_FOUND');
    expect(data.subject_catalogue_versions).toHaveLength(0);
  });

  it.each([
    ['another school', { organization_id: SCHOOL_B }],
    ['another tenant', { tenant_id: T2, organization_id: SCHOOL_A }],
  ])('is unaffected by the keys and versions of %s', async (_label, scope) => {
    const foreign = foreignDraft({ ...scope, intent_id: 'k-d' });
    const { service, data } = await setup({
      subject_catalogue_drafts: [foreign],
      subject_catalogue_versions: [
        {
          ...foreign,
          id: 'v-foreign',
          draft_id: foreign.id,
          version_no: 5,
          published_by: APPROVER,
          intent_id: 'k-p',
        },
      ],
    });
    const published = await publishOne(service, {}, 'k');
    expect(published.version).toBe(1);
    expect(data.subject_catalogue_drafts).toHaveLength(2);
    expect(data.subject_catalogue_versions).toHaveLength(2);
  });

  it('lists only the drafts of the named school, with their publication', async () => {
    const { service } = await setup({
      subject_catalogue_drafts: [
        foreignDraft({}),
        foreignDraft({
          id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
          tenant_id: T2,
          organization_id: SCHOOL_A,
        }),
      ],
    });
    await publishOne(service, {}, 'k1');
    const page = await service.list(drafter, { organization_id: SCHOOL_A });
    expect(page.data).toEqual([
      expect.objectContaining({
        organization_id: SCHOOL_A,
        published_version: 1,
      }),
    ]);
    expect(page.meta.total).toBe(1);
    expect(page.pagination).toBe('LIVE_KEYSET');
  });

  it('pages 101 drafts as 100 and then 1', async () => {
    const { service } = await setup();
    for (let i = 0; i < 101; i += 1) {
      await service.draft(
        drafter,
        draftDto({ reason: `Decision ${i}` }),
        `k${i}`,
      );
    }
    const first = await service.list(drafter, {
      organization_id: SCHOOL_A,
      limit: 100,
    });
    const second = await service.list(drafter, {
      organization_id: SCHOOL_A,
      limit: 100,
      cursor: first.meta.nextCursor!,
    });
    expect([first.data.length, second.data.length]).toEqual([100, 1]);
  });
});

describe('STRUCT-SUBJ-003 core-subject reader', () => {
  const legacy = [
    { id: 'c1', tenant_id: T1, subject_code: 'ENG', is_core: true },
    { id: 'c2', tenant_id: T2, subject_code: 'ART', is_core: true },
  ];

  it('behaves as before when the school has published nothing, ignoring a draft', async () => {
    const db = await setup({ subject_catalog: [...legacy] });
    await db.service.draft(drafter, draftDto(), 'k');
    expect(await core(db, SCHOOL_A)).toEqual(['ENG']);
  });

  it('uses the highest published version per code, for that school only', async () => {
    const db = await setup({ subject_catalog: [...legacy] });
    await publishOne(db.service, {}, 'k1');
    await publishOne(db.service, { subject_code: 'ENG', is_core: false }, 'k2');
    expect(await core(db, SCHOOL_A)).toEqual(['MATH']);
    expect(await core(db, SCHOOL_B)).toEqual(['ENG']);
    await publishOne(db.service, { is_core: false, base_version: 1 }, 'k3');
    expect(await core(db, SCHOOL_A)).toEqual([]);
  });

  it('reads every page of publications, not only the first', async () => {
    const version = (i: number) => ({
      id: `v${String(i).padStart(3, '0')}`,
      tenant_id: T1,
      organization_id: SCHOOL_A,
      subject_code: `C${i}`,
      is_core: true,
      version_no: 1,
    });
    const db = await setup({
      subject_catalogue_versions: Array.from({ length: 201 }, (_, i) =>
        version(i),
      ),
    });
    expect(await core(db, SCHOOL_A)).toHaveLength(201);
  });

  it('answers a concurrent writer with a stable conflict, and hides nothing else', async () => {
    const { service, tables } = await setup();
    const { create } = tables.subject_catalogue_drafts;
    create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('duplicate', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    expect(await code(service.draft(drafter, draftDto(), 'k'))).toBe(
      '409 SUBJECT_CATALOGUE_CHANGED_CONCURRENTLY',
    );
    create.mockRejectedValueOnce(new Error('store down'));
    await expect(service.draft(drafter, draftDto(), 'k')).rejects.toThrow(
      'store down',
    );
  });

  it('ignores a publication of another tenant for the same school id', async () => {
    const db = await setup({
      subject_catalogue_versions: [
        {
          id: 'v',
          tenant_id: T2,
          organization_id: SCHOOL_A,
          subject_code: 'ART',
          is_core: true,
          version_no: 1,
        },
      ],
    });
    expect(await core(db, SCHOOL_A)).toEqual([]);
  });
});
