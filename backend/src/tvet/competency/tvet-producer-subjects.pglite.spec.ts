import {
  describeRuleRequests,
  invalidationVoidedResults,
} from './tvet-producer-subjects.helper';
import {
  AUTHOR,
  FOREIGN,
  HOME,
  IDS,
  startScopeDatabase,
  uuid,
} from './tvet-producer-scope.spec-helper';

jest.setTimeout(60_000);

const named = { isNamedApprover: () => Promise.resolve(true) };
const nobody = { isNamedApprover: () => Promise.resolve(false) };

describe('J160-J162-SCREENS AC5: what the approver is shown, on a real database', () => {
  let db: ReturnType<typeof startScopeDatabase>;
  beforeAll(() => {
    db = startScopeDatabase();
  });
  beforeEach(async () => {
    await db.reset();
    await db.send(`
      ALTER TABLE public.programs ADD program_name text;
      ALTER TABLE public.certification_rule_versions ADD version_no int, ADD source_document_ref text;
      ALTER TABLE public.students ADD admission_number text, ADD first_name text, ADD last_name text;
      ALTER TABLE public.competency_component_outcomes ADD component_key text, ADD value text;
      CREATE TABLE public.profiles (id uuid PRIMARY KEY, tenant_id uuid, full_name text);
      CREATE TABLE public.competency_award_decisions (id uuid PRIMARY KEY, tenant_id uuid, organization_id uuid,
        student_id uuid, program_id uuid, decision text, evidence_set jsonb, decided_by uuid, supersedes uuid);
      UPDATE public.programs SET program_name='Welding';
      UPDATE public.certification_rule_versions SET version_no=1, source_document_ref='doc-1';
      UPDATE public.students SET admission_number='A-1', first_name='Lee', last_name='Ray';
      UPDATE public.competency_component_outcomes SET component_key='theory', value='competent';
    `);
    await db.insert('profiles', {
      id: AUTHOR,
      tenant_id: HOME.tenantId,
      full_name: 'Ann Assessor',
    });
    await db.insert('tvet_producer_submissions', {
      id: IDS.submission,
      ...db.at(HOME),
      family: 'competency_outcome_invalidations',
      author_id: AUTHOR,
      outcome_id: IDS.outcome,
      payload: '{}',
    });
    const award = (n: number, evidence: string[], extra: object = {}) =>
      db.insert('competency_award_decisions', {
        id: uuid(n),
        ...db.at(HOME),
        student_id: IDS.student,
        program_id: IDS.programme,
        decision: 'award',
        evidence_set: JSON.stringify(evidence),
        decided_by: AUTHOR,
        ...extra,
      });
    await award(30, [IDS.outcome]);
    await award(31, [uuid(99)]); // other evidence: not voided
    await award(32, [IDS.outcome]); // superseded: no longer a result
    await award(33, [], { decision: 'withdraw', supersedes: uuid(32) });
  });
  afterAll(() => db.close());

  const read = (
    query: { afterId?: string; limit?: number } = {},
    ctx = HOME,
    approvers = named,
  ) =>
    invalidationVoidedResults(db.store, ctx, IDS.submission, query, approvers);

  it('counts and names the outcome and each award that cites it', async () => {
    await expect(read()).resolves.toEqual({
      requested_by: 'Ann Assessor',
      total: 2,
      data: [
        {
          id: IDS.outcome,
          kind: 'component_outcome',
          learner: 'A-1 - Lee Ray',
          name: 'theory',
          result: 'competent',
          recorded_by: 'Ann Assessor',
        },
        {
          id: uuid(30),
          kind: 'award_decision',
          learner: 'A-1 - Lee Ray',
          name: 'Welding',
          result: 'award',
          recorded_by: 'Ann Assessor',
        },
      ],
      next_cursor: null,
    });
  });

  it('pages the list and keeps the whole count', async () => {
    const first = await read({ limit: 1 });
    expect(first).toMatchObject({ total: 2, next_cursor: IDS.outcome });
    expect(first.data.map((row) => row.id)).toEqual([IDS.outcome]);
    const second = await read({ limit: 1, afterId: IDS.outcome });
    expect(second).toMatchObject({ total: 2, next_cursor: null });
    expect(second.data.map((row) => row.id)).toEqual([uuid(30)]);
  });

  it('lists the voided outcome first, whatever the ids sort like', async () => {
    await db.insert('competency_award_decisions', {
      id: uuid(1),
      ...db.at(HOME),
      student_id: IDS.student,
      program_id: IDS.programme,
      decision: 'award',
      evidence_set: JSON.stringify([IDS.outcome]),
      decided_by: AUTHOR,
    });
    const first = await read({ limit: 1 });
    expect(first.data.map((row) => row.id)).toEqual([IDS.outcome]);
    const second = await read({ limit: 1, afterId: IDS.outcome });
    expect(second.data.map((row) => row.id)).toEqual([uuid(1)]);
    const third = await read({ limit: 1, afterId: uuid(1) });
    expect(third.data.map((row) => row.id)).toEqual([uuid(30)]);
  });

  it('refuses a person the school has not named', async () => {
    await expect(read({}, HOME, nobody)).rejects.toMatchObject({
      response: { code: 'PRODUCER.NAMED_APPROVER.REQUIRED' },
    });
  });

  it.each(FOREIGN)('answers not found for $label', async (foreign) => {
    await expect(
      read({}, { actorId: HOME.actorId, ...foreign }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('names the programme and certification version of a rule request', async () => {
    const row = {
      id: IDS.submission,
      payload: {
        programmeId: IDS.programme,
        certificationRuleVersionId: IDS.certification,
      },
    };
    await expect(describeRuleRequests(db.store, HOME, [row])).resolves.toEqual([
      {
        ...row,
        subject: {
          programme: 'Welding',
          certification_version: 'Version 1: doc-1',
        },
      },
    ]);
    await expect(
      describeRuleRequests(db.store, { ...HOME, ...FOREIGN[1] }, [row]),
    ).resolves.toEqual([{ ...row, subject: null }]);
  });
});
