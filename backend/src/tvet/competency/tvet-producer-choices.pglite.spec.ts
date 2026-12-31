import {
  competencyRuleChoices,
  outcomeInvalidationChoices,
} from './tvet-producer-choices.helper';
import {
  AUTHOR,
  FOREIGN,
  HOME,
  IDS,
  startScopeDatabase,
  uuid,
} from './tvet-producer-scope.spec-helper';

jest.setTimeout(60_000);

const author = { ...HOME, actorId: AUTHOR };

describe('J160-J162-SCREENS AC2: the form lists against a real database', () => {
  let db: ReturnType<typeof startScopeDatabase>;
  beforeAll(() => {
    db = startScopeDatabase();
  });
  beforeEach(async () => {
    await db.reset();
    // The columns the choice reads name beyond the producer SQL's own.
    await db.send(`
      ALTER TABLE public.programs ADD program_name text;
      ALTER TABLE public.certification_rule_versions ADD version_no int, ADD source_document_ref text;
      ALTER TABLE public.students ADD admission_number text, ADD first_name text, ADD last_name text, ADD deleted_at timestamptz;
      ALTER TABLE public.competency_component_outcomes ADD component_key text, ADD value text, ADD recorded_at timestamptz DEFAULT now();
      UPDATE public.programs SET program_name='Welding';
      UPDATE public.certification_rule_versions SET version_no=1, source_document_ref='doc-1';
      UPDATE public.students SET admission_number='A-1', first_name='Lee', last_name='Ray';
      UPDATE public.competency_component_outcomes SET component_key='theory', value='competent';
    `);
  });
  afterAll(() => db.close());

  const rules = (ctx = author) =>
    competencyRuleChoices(db.store, ctx, IDS.programme);
  const outcomes = (ctx = author, search?: string) =>
    outcomeInvalidationChoices(db.store, ctx, {
      search,
      studentId: IDS.student,
    });

  it('offers the programme and certification version the caller authored', async () => {
    await expect(rules()).resolves.toEqual({
      programmes: [{ id: IDS.programme, name: 'Welding' }],
      certification_rule_versions: [
        { id: IDS.certification, version_no: 1, source: 'doc-1' },
      ],
    });
  });

  it('offers nothing another person authored', async () => {
    await expect(rules(HOME)).resolves.toEqual({
      programmes: [],
      certification_rule_versions: [],
    });
  });

  it('offers the learner and the outcome not yet invalidated', async () => {
    const found = await outcomes(author, 'lee');
    expect(found.learners).toEqual([
      { id: IDS.student, label: 'A-1 - Lee Ray' },
    ]);
    expect(found.outcomes).toMatchObject([
      { id: IDS.outcome, rule_version_id: IDS.rule, component_key: 'theory' },
    ]);
    await db.insert('competency_outcome_invalidations', {
      id: uuid(20),
      ...db.at(HOME),
      outcome_id: IDS.outcome,
    });
    await expect(outcomes()).resolves.toMatchObject({ outcomes: [] });
  });

  it('J160-INVALIDATION-CHOICES offers only outcomes the caller recorded as assessor', async () => {
    const other = { ...HOME, actorId: uuid(77) };
    await expect(outcomes(other)).resolves.toEqual({
      learners: [],
      outcomes: [],
    });
  });

  it('treats a wildcard in the search as text', async () => {
    await expect(outcomes(author, '%')).resolves.toMatchObject({
      learners: [],
    });
  });

  it.each(FOREIGN)('offers nothing of $label', async (foreign) => {
    const outsider = {
      actorId: AUTHOR,
      tenantId: foreign.tenantId,
      organizationId: foreign.organizationId,
    };
    await expect(rules(outsider)).resolves.toEqual({
      programmes: [],
      certification_rule_versions: [],
    });
    await expect(outcomes(outsider)).resolves.toEqual({
      learners: [],
      outcomes: [],
    });
  });
});
