import { TvetPlacementCapability } from '../common/capabilities/tvet-placement.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import {
  captureDenials,
  codeOf,
  detailsOf,
  expectNoCompletion,
  expectTenantAndSchoolScoped,
  FOREIGN_SCOPE,
  grants,
  INSTITUTION_ASSESSOR,
  INSTITUTION_FULL,
  LEARNER,
  ORG,
  OUTCOME_AUTHORITY,
  outcomeInput,
  PLACEMENT,
  SCHEMA_V2,
  SCOPE,
  services,
  SITE_ASSESSOR,
  SITE_FULL,
  TENANT,
  world,
} from './tvet-placement-adversarial.spec-helper';
import { PlacementGrantSource } from './tvet-placement-capability.guard';

/**
 * US-92.5 (BP-BLUEPRINT-0621-001 / BP-BLUEPRINT-0621-AC-001): assess through
 * approved assessor roles and schemas. Independent test: a single 0-100
 * supervisor score submitted to a programme whose accreditor requires three
 * components and a second assessor is refused, listing the required
 * components and roles; each required role is then recorded as its own
 * immutable outcome and nothing is averaged. Real assessment and outcome
 * services over a mocked Prisma, tenant and school scoped.
 */
const singleScore = {
  intent_id: 'intent-us925-score-01',
  schema_version: 2,
  role: 'site_supervisor',
  outcomes: [{ component_key: 'overall_score', outcome: '78' }],
};

describe('US-92.5 assess through approved assessor roles and schemas (BP-BLUEPRINT-0621-AC-001)', () => {
  let denials: ReturnType<typeof captureDenials>;
  beforeEach(() => {
    denials = captureDenials();
  });
  afterEach(() => denials.restore());

  it('independent test: a single 0-100 score is refused naming the required components and roles, and nothing is written', async () => {
    const w = world();
    const g = grants();
    const { assessment } = services(w, g.source);

    const details = await detailsOf(
      assessment.record(PLACEMENT, TENANT, SITE_ASSESSOR, singleScore, SCOPE),
    );

    expect(details).toEqual({
      missing_components: [
        'practical_skill',
        'professional_conduct',
        'workplace_safety',
      ],
      unknown_components: ['overall_score'],
      duplicate_components: [],
      invalid_outcomes: [],
      required: [
        {
          component_key: 'practical_skill',
          required_roles: ['site_supervisor'],
        },
        {
          component_key: 'professional_conduct',
          required_roles: ['site_supervisor'],
        },
        {
          component_key: 'workplace_safety',
          required_roles: ['site_supervisor', 'institution_assessor'],
        },
      ],
    });
    expect(
      await codeOf(
        assessment.record(PLACEMENT, TENANT, SITE_ASSESSOR, singleScore, SCOPE),
      ),
    ).toBe(ErrorCode.PLACEMENT_SCHEMA_MISMATCH);
    expect(w.state.components).toEqual([]);
    expect(w.audit.logAwait).not.toHaveBeenCalled();
    expect(g.queries[0]).toEqual({
      tenantId: TENANT,
      actorId: SITE_ASSESSOR,
      organizationId: ORG,
      scope: 'site_supervisor',
    });
    expectTenantAndSchoolScoped(w);
  });

  it('each required assessor role is recorded as its own immutable component outcomes', async () => {
    const w = world();
    const { assessment } = services(w);

    const site = await assessment.record(
      PLACEMENT,
      TENANT,
      SITE_ASSESSOR,
      SITE_FULL,
      SCOPE,
    );
    const institution = await assessment.record(
      PLACEMENT,
      TENANT,
      INSTITUTION_ASSESSOR,
      INSTITUTION_FULL,
      SCOPE,
    );

    expect(site.outcomes).toHaveLength(3);
    expect(institution.outcomes).toHaveLength(1);
    expect(
      w.state.components.map((c) => [
        c.component_key,
        c.role,
        c.assessor_id,
        c.outcome,
      ]),
    ).toEqual([
      ['practical_skill', 'site_supervisor', SITE_ASSESSOR, '4'],
      ['professional_conduct', 'site_supervisor', SITE_ASSESSOR, 'competent'],
      ['workplace_safety', 'site_supervisor', SITE_ASSESSOR, 'competent'],
      [
        'workplace_safety',
        'institution_assessor',
        INSTITUTION_ASSESSOR,
        'competent',
      ],
    ]);
    for (const c of w.state.components) {
      expect(c).toMatchObject({
        tenant_id: TENANT,
        organization_id: ORG,
        schema_id: SCHEMA_V2,
        schema_version: 2,
      });
    }
    expect(w.audit.logAwait).toHaveBeenCalledTimes(2);
    expectTenantAndSchoolScoped(w);
  });

  it('no average decides: a not-yet-competent second assessment refuses completion although the first passed', async () => {
    const w = world();
    const { assessment, outcome } = services(w);
    await assessment.record(PLACEMENT, TENANT, SITE_ASSESSOR, SITE_FULL, SCOPE);
    await assessment.record(
      PLACEMENT,
      TENANT,
      INSTITUTION_ASSESSOR,
      {
        ...INSTITUTION_FULL,
        outcomes: [
          { component_key: 'workplace_safety', outcome: 'not_yet_competent' },
        ],
      },
      SCOPE,
    );

    const details = await detailsOf(
      outcome.record(
        PLACEMENT,
        TENANT,
        OUTCOME_AUTHORITY,
        outcomeInput('completed', 3),
        SCOPE,
      ),
    );
    expect(details.unmet).toEqual([
      {
        component_key: 'workplace_safety',
        role: 'institution_assessor',
        reason: 'not_passing',
      },
    ]);
    expectNoCompletion(w);
  });

  it('with every required role recorded and passing, the approved rule (not an average) admits completion', async () => {
    const w = world();
    const { assessment, outcome } = services(w);
    await assessment.record(PLACEMENT, TENANT, SITE_ASSESSOR, SITE_FULL, SCOPE);
    await assessment.record(
      PLACEMENT,
      TENANT,
      INSTITUTION_ASSESSOR,
      INSTITUTION_FULL,
      SCOPE,
    );

    const row = await outcome.record(
      PLACEMENT,
      TENANT,
      OUTCOME_AUTHORITY,
      outcomeInput('completed', 3),
      SCOPE,
    );
    expect(row).toMatchObject({
      outcome_kind: 'completed',
      schema_version: 2,
      rule_snapshot: {
        schema_version: 2,
        accreditor_ref: 'accreditor-rule-v2',
        recorded_outcomes: 4,
      },
    });
    expect(Object.keys(row)).not.toContain('final_score');
  });

  it('one person cannot fill both required roles of a component', async () => {
    const w = world();
    const { assessment } = services(w);
    await assessment.record(PLACEMENT, TENANT, SITE_ASSESSOR, SITE_FULL, SCOPE);
    expect(
      await codeOf(
        assessment.record(
          PLACEMENT,
          TENANT,
          SITE_ASSESSOR,
          INSTITUTION_FULL,
          SCOPE,
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_ACTOR_CONFLICTED);
    expect(
      w.state.components.filter((c) => c.role === 'institution_assessor'),
    ).toEqual([]);
  });

  it('each role is authorized independently: a grant for one role does not authorize the other', async () => {
    const w = world();
    const siteOnly: PlacementGrantSource = {
      granted: async (q): Promise<readonly TvetPlacementCapability[]> =>
        q.scope === 'site_supervisor' ? ['placement.assessment.record'] : [],
    };
    const { assessment } = services(w, siteOnly);
    await assessment.record(PLACEMENT, TENANT, SITE_ASSESSOR, SITE_FULL, SCOPE);
    expect(
      await codeOf(
        assessment.record(
          PLACEMENT,
          TENANT,
          INSTITUTION_ASSESSOR,
          INSTITUTION_FULL,
          SCOPE,
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_CAPABILITY_UNGRANTED);
    expect(w.state.components).toHaveLength(3);
  });

  it('the learner and a declared conflicted actor cannot assess', async () => {
    const w = world();
    w.state.conflicts.push({
      tenant_id: TENANT,
      placement_id: PLACEMENT,
      declared_actor_id: INSTITUTION_ASSESSOR,
    });
    const { assessment } = services(w);
    expect(
      await codeOf(
        assessment.record(PLACEMENT, TENANT, LEARNER, SITE_FULL, SCOPE),
      ),
    ).toBe(ErrorCode.PLACEMENT_ACTOR_CONFLICTED);
    expect(
      await codeOf(
        assessment.record(
          PLACEMENT,
          TENANT,
          INSTITUTION_ASSESSOR,
          INSTITUTION_FULL,
          SCOPE,
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_ACTOR_CONFLICTED);
    expect(w.state.components).toEqual([]);
  });

  it('a submission against a superseded schema version is refused as stale', async () => {
    const w = world();
    const { assessment } = services(w);
    expect(
      await codeOf(
        assessment.record(
          PLACEMENT,
          TENANT,
          SITE_ASSESSOR,
          { ...SITE_FULL, schema_version: 1 },
          SCOPE,
        ),
      ),
    ).toBe(ErrorCode.WORKFLOW_VERSION_STALE);
    expect(w.state.components).toEqual([]);
  });

  it('a programme with no published schema cannot be assessed', async () => {
    const w = world();
    w.state.schemas = [];
    const { assessment } = services(w);
    expect(
      await codeOf(
        assessment.record(PLACEMENT, TENANT, SITE_ASSESSOR, SITE_FULL, SCOPE),
      ),
    ).toBe(ErrorCode.PLACEMENT_SCHEMA_UNCONFIGURED);
  });

  it('an assessor of another school cannot reach the placement', async () => {
    const w = world();
    const { assessment } = services(w);
    expect(
      await codeOf(
        assessment.record(
          PLACEMENT,
          TENANT,
          SITE_ASSESSOR,
          SITE_FULL,
          FOREIGN_SCOPE,
        ),
      ),
    ).toBe('NotFoundException');
    expect(w.state.components).toEqual([]);
  });
});
