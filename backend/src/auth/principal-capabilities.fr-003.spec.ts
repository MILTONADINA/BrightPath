import {
  AUTHORITY_PATHS,
  PRINCIPAL_OPERATION_METADATA,
} from '../common/capabilities/principal-capabilities.capabilities';
import { recheckDelayedWork } from '../common/graph-principal-capabilities-policy-helper';
import {
  ADMIN,
  MemoryGrantStore,
  NOW,
  SCHOOL_A,
  T1,
  grant,
} from './principal-capabilities.spec-helper';

const OP = 'test.fixture.every_path';

/** FR-003: request, replay, event, export, file, job and provider-effect paths re-check current authority. */
describe('FR-003 every delayed path re-checks current authority', () => {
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

  const delayed = AUTHORITY_PATHS.filter((p) => p !== 'request') as Exclude<
    (typeof AUTHORITY_PATHS)[number],
    'request'
  >[];
  const work = (path: (typeof delayed)[number]) => ({
    path,
    tenantId: T1,
    organizationId: SCHOOL_A,
    principalId: ADMIN,
    operationId: OP,
    initiatedAt: NOW,
  });

  it.each(delayed)(
    '%s: the valid scoped counterpart proceeds',
    async (path) => {
      const store = new MemoryGrantStore([grant({ operations: [OP] })]);
      expect((await recheckDelayedWork(store, work(path), NOW)).outcome).toBe(
        'PROCEED',
      );
    },
  );

  it.each(delayed)('%s: revoked authority denies new work', async (path) => {
    const store = new MemoryGrantStore([
      grant({ operations: [OP], status: 'REVOKED' }),
    ]);
    expect((await recheckDelayedWork(store, work(path), NOW)).outcome).toBe(
      'DENY',
    );
  });

  it('denies a path the operation does not declare', async () => {
    const store = new MemoryGrantStore([
      grant({ operations: ['access.grant.read'] }),
    ]);
    const result = await recheckDelayedWork(
      store,
      { ...work('export'), operationId: 'access.grant.read' },
      NOW,
    );
    expect(result.decision).toEqual(
      expect.objectContaining({ allowed: false, reason: 'PATH_NOT_DECLARED' }),
    );
  });
});
