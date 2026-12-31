import { INSTITUTION_SETUP_CAPABILITIES as CAP } from '../common/capabilities/institution-model-setup.capabilities';
import {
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
import {
  INSTITUTION_AUTHORITY_OPERATIONS,
  assertLeafAuthority,
} from '../common/capabilities/institution-model-authority.capabilities';
import {
  LEAF_A,
  TENANT,
  createAuthorityPrisma,
  grantRole,
} from './organization-authority.spec-fixture';

describe('feature 62 row FR-021', () => {
  it('BP-BLUEPRINT-0493-001 BP-BLUEPRINT-0494-001 BP-BLUEPRINT-0495-001 BP-BLUEPRINT-0496-001 BP-BLUEPRINT-0497-001 BP-BLUEPRINT-0498-001 BP-BLUEPRINT-0499-001 BP-BLUEPRINT-0500-001 BP-BLUEPRINT-0501-001 BP-BLUEPRINT-0502-001 BP-BLUEPRINT-0501-ASSIGNMENT-001 BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001 BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001 BP-TERTIARY-FACULTY-VERSION-001 BP-TERTIARY-DEPARTMENT-VERSION-001 BP-TERTIARY-UNIT-APPOINT-001 BP-PROFESSIONAL-REGISTRATION-PREPARE-001 FR-021: tertiary and TVET types stay denied unless the signed profile admits the exact operation, whatever the table data', async () => {
    // Register snapshot: every owned row is PENDING, so nothing is activatable.
    for (const op of ALL_SETUP_OPERATIONS) {
      const v = evaluateInstitutionOperation(
        { operation: op, rowId: 'BP-BLUEPRINT-0502-001' },
        DEFAULT_INSTITUTION_ACTIVATION_SOURCE,
      );
      expect(v).toMatchObject({
        allowed: false,
        refusal: 'row_not_activatable',
      });
    }
    // Even with a profile admitting every operation, each restricted type is refused with no write.
    expect(RESTRICTED_INSTITUTION_TYPES.length).toBeGreaterThan(0);
    for (const type of RESTRICTED_INSTITUTION_TYPES) {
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
    }
    // The first-school types still need the exact operation admitted.
    const none = evaluateInstitutionOperation(
      { operation: CAP.CREATE, rowId: 'r', institutionType: 'PRIMARY' },
      activationSource([]),
    );
    expect(none).toMatchObject({
      allowed: false,
      refusal: 'operation_not_admitted',
    });
    // Authority operations are deny-by-default: no role label grants any of them.
    const prisma = createAuthorityPrisma();
    const user = '21000000-0000-4000-8000-000000000001';
    for (const role of ['admin', 'org_admin', 'owner', 'principal'])
      grantRole(prisma, user, LEAF_A, role);
    for (const op of Object.values(INSTITUTION_AUTHORITY_OPERATIONS))
      await expect(
        assertLeafAuthority(
          prisma,
          { tenantId: TENANT, userId: user, secondFactorVerified: true },
          LEAF_A,
          op,
        ),
      ).rejects.toMatchObject({
        status: 403,
        code: 'INSTITUTION_AUTHORITY.CAPABILITY.DENIED',
      });
  });
});
