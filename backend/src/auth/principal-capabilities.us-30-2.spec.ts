import {
  AUTHORITY_PATHS,
  PRINCIPAL_OPERATION_METADATA,
} from '../common/capabilities/principal-capabilities.capabilities';
import {
  evaluatePrincipalAuthority,
  recheckDelayedWork,
} from '../common/graph-principal-capabilities-policy-helper';
import {
  ADMIN,
  MemoryGrantStore,
  NOW,
  SCHOOL_A,
  T1,
  grant,
} from './principal-capabilities.spec-helper';

const OP = 'test.fixture.seven_paths';

/** US-30.2: all seven paths authorize identically; revoked actors create no effect, scoped counterparts succeed. */
describe('US-30.2 consistent authorization across the seven paths', () => {
  beforeAll(() => {
    PRINCIPAL_OPERATION_METADATA[OP] = {
      operationId: OP,
      scope: 'SCHOOL',
      relationship: 'NONE',
      purpose: 'NONE',
      time: 'GRANT_WINDOW',
      mfa: 'NONE',
      duty: 'NONE',
      delegable: false,
      paths: AUTHORITY_PATHS,
    };
  });
  afterAll(() => {
    delete PRINCIPAL_OPERATION_METADATA[OP];
  });

  const decide = async (
    store: MemoryGrantStore,
    path: (typeof AUTHORITY_PATHS)[number],
  ) => {
    if (path === 'request') {
      const d = await evaluatePrincipalAuthority(store, {
        tenantId: T1,
        principalId: ADMIN,
        organizationId: SCHOOL_A,
        operationId: OP,
        at: NOW,
        context: { path, mfaVerified: false },
      });
      return d.allowed;
    }
    const r = await recheckDelayedWork(
      store,
      {
        path,
        tenantId: T1,
        organizationId: SCHOOL_A,
        principalId: ADMIN,
        operationId: OP,
        initiatedAt: NOW,
      },
      NOW,
    );
    return r.outcome === 'PROCEED';
  };

  it.each(AUTHORITY_PATHS)(
    '%s: valid scoped actor succeeds, revoked actor is denied',
    async (path) => {
      expect(
        await decide(new MemoryGrantStore([grant({ operations: [OP] })]), path),
      ).toBe(true);
      expect(
        await decide(
          new MemoryGrantStore([
            grant({ operations: [OP], status: 'REVOKED' }),
          ]),
          path,
        ),
      ).toBe(false);
    },
  );

  it('removing the path from the operation declaration flips the matching fixture', async () => {
    const meta = PRINCIPAL_OPERATION_METADATA[OP]!;
    PRINCIPAL_OPERATION_METADATA[OP] = { ...meta, paths: ['request'] };
    expect(
      await decide(
        new MemoryGrantStore([grant({ operations: [OP] })]),
        'export',
      ),
    ).toBe(false);
    PRINCIPAL_OPERATION_METADATA[OP] = meta;
    expect(
      await decide(
        new MemoryGrantStore([grant({ operations: [OP] })]),
        'export',
      ),
    ).toBe(true);
  });
});
