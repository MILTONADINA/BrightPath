import { INSTITUTION_SETUP_CAPABILITIES as CAP } from '../common/capabilities/institution-model-setup.capabilities';
import {
  assertInstitutionOperationAdmitted,
  SETUP_ACTIVATION_SOURCE,
  DEFAULT_INSTITUTION_ACTIVATION_SOURCE,
  evaluateInstitutionOperation,
} from './organization-activation-applicability.helper';
import { RESTRICTED_INSTITUTION_TYPES } from './organization-institutions-taxonomy.constants';
import {
  ALL_SETUP_OPERATIONS,
  OWNER_TENANT_WIDE,
  activationSource,
  actor,
  buildServices,
  createDto,
} from './organization-institutions-spec-fixture';

describe('FR-021: pending applicability and unprofiled tiers are denied server-side', () => {
  it('the register snapshot keeps every owned row PENDING, so every setup operation is not activatable', () => {
    expect(Array.from(ALL_SETUP_OPERATIONS).length).toBeGreaterThan(0);
    for (const op of ALL_SETUP_OPERATIONS) {
      const v = evaluateInstitutionOperation(
        { operation: op, rowId: 'BP-BLUEPRINT-0496-001' },
        DEFAULT_INSTITUTION_ACTIVATION_SOURCE,
      );
      expect(v).toMatchObject({
        allowed: false,
        refusal: 'row_not_activatable',
      });
      expect(
        v.applicability.blockers.every((b) => b.reason === 'PENDING'),
      ).toBe(true);
    }
  });

  it('a single PENDING cell blocks even when the profile admits the operation', () => {
    const v = evaluateInstitutionOperation(
      { operation: CAP.CREATE, rowId: 'x' },
      activationSource(ALL_SETUP_OPERATIONS, true),
    );
    expect(v.allowed).toBe(false);
  });

  it.each(RESTRICTED_INSTITUTION_TYPES)(
    'a %s operation not admitted by the profile is denied regardless of table data',
    async (type) => {
      const s = buildServices(
        OWNER_TENANT_WIDE,
        activationSource(ALL_SETUP_OPERATIONS),
      );
      await expect(
        s.institutions.create(
          actor,
          createDto({ institution_type: type }),
          'k',
        ),
      ).rejects.toMatchObject({
        status: 404,
        code: 'RELEASE.OPERATION.DISABLED',
      });
      expect(s.calls).toHaveLength(0);
    },
  );

  it('PRIMARY and SECONDARY need no tier dependency, but still need the exact operation', () => {
    const src = activationSource([]);
    expect(
      evaluateInstitutionOperation(
        { operation: CAP.CREATE, rowId: 'r', institutionType: 'PRIMARY' },
        src,
      ).refusal,
    ).toBe('operation_not_admitted');
    const ok = activationSource([CAP.CREATE]);
    expect(
      evaluateInstitutionOperation(
        { operation: CAP.CREATE, rowId: 'r', institutionType: 'SECONDARY' },
        ok,
      ).allowed,
    ).toBe(true);
  });

  it('a principal with no grant is refused', async () => {
    const s = buildServices(
      OWNER_TENANT_WIDE,
      activationSource(ALL_SETUP_OPERATIONS),
      {},
    );
    await expect(
      s.institutions.create(
        actor,
        createDto({ institution_type: 'PRIMARY' }),
        'k',
      ),
    ).rejects.toMatchObject({ status: 403 });
  });
});

describe('set-up operations outside a release profile (P5-44)', () => {
  const saved = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = saved;
  });
  const ask = (operation: string) => () =>
    assertInstitutionOperationAdmitted(
      { operation, rowId: 'r', institutionType: 'PRIMARY' },
      SETUP_ACTIVATION_SOURCE,
      'leaf',
    );

  it('run in an unrestricted runtime and are not enabled in a restricted one', () => {
    expect(ask(CAP.POLICY_PUBLISH)).not.toThrow();
    process.env.NODE_ENV = 'production';
    expect(ask(CAP.POLICY_PUBLISH)).toThrow();
  });

  it('never open the subject resolver or a tier dependency', () => {
    expect(ask(CAP.POLICY_RESOLVE)).toThrow();
    expect(() =>
      assertInstitutionOperationAdmitted(
        {
          operation: CAP.TAXONOMY_APPEND,
          rowId: 'r',
          institutionType: 'UNIVERSITY',
        },
        SETUP_ACTIVATION_SOURCE,
        'leaf',
      ),
    ).toThrow();
  });
});
