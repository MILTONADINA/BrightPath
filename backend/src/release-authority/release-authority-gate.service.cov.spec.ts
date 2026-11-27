import { Logger, type ExecutionContext } from '@nestjs/common';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { verifyBootPolicy } from './boot-policy-verifier.helper';
import { RELEASE_AUTHORITY_ADMISSION } from './release-authority-gate.helper';
import type { ExecutionBoundaryDefinition } from './release-authority-execution-boundary.helper';

jest.mock('./boot-policy-verifier.helper', () => ({
  verifyBootPolicy: jest.fn(),
}));

const verify = verifyBootPolicy as jest.Mock;
const KEY = RELEASE_AUTHORITY_ADMISSION as never;

function gate(
  store: Record<string, jest.Mock>,
  boot: Record<string, unknown> = {},
) {
  return new ReleaseAuthorityGate(
    store as never,
    {
      policy_bytes: 'p',
      anchor_digest: 'a',
      observation: {},
      catalogue: { ids: new Set(['op.read']) },
      target: { t: 1 },
      artifact_manifest_digest: 'sha256:art',
      ...boot,
    } as never,
  );
}

function handler() {}
function httpContext(request: Record<string, unknown>): ExecutionContext {
  return {
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => request }),
    getClass: () => class X {},
    getHandler: () => handler,
  } as unknown as ExecutionContext;
}

describe('ReleaseAuthorityGate failure branches', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    jest.clearAllMocks();
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });
  afterEach(() => warn.mockRestore());

  it('does nothing on recheck when no admission was recorded', async () => {
    const store = { generation: jest.fn() };
    await expect(
      gate(store).recheckBeforeFirstByte({}),
    ).resolves.toBeUndefined();
    expect(store.generation).not.toHaveBeenCalled();
  });

  it('denies a recheck for an unresolved cohort without reading the store', async () => {
    const store = { generation: jest.fn() };
    await expect(
      gate(store).recheckBeforeFirstByte({
        [KEY]: { manifest_digest: null, target_key: 'k' },
      } as never),
    ).rejects.toThrow();
    expect(store.generation).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(
      'release_authority_denied_total{reason=COHORT_UNRESOLVED}',
    );
  });

  it('denies a recheck when the store is unreadable', async () => {
    const store = { generation: jest.fn().mockRejectedValue(new Error('db')) };
    await expect(
      gate(store).recheckBeforeFirstByte({
        [KEY]: { manifest_digest: 'd', target_key: 'k', generation: 1n },
      } as never),
    ).rejects.toThrow();
    expect(store.generation).toHaveBeenCalledWith('k');
    expect(warn).toHaveBeenCalledWith(
      'release_authority_denied_total{reason=AUTHORITY_STORE_UNAVAILABLE}',
    );
  });

  it('denies with the first boot-policy finding, or the default code', async () => {
    verify.mockReturnValueOnce({ ok: false, findings: ['POLICY_TAMPERED'] });
    await expect(
      gate({}).admitRestricted(httpContext({ method: 'GET' })),
    ).rejects.toThrow();
    expect(warn).toHaveBeenLastCalledWith(
      'release_authority_denied_total{reason=POLICY_TAMPERED}',
    );
    verify.mockReturnValueOnce({ ok: false, findings: [] });
    await expect(
      gate({}).admitRestricted(httpContext({ method: 'GET' })),
    ).rejects.toThrow();
    expect(warn).toHaveBeenLastCalledWith(
      'release_authority_denied_total{reason=BOOT_POLICY_INVALID}',
    );
  });

  it('denies when the deployment identity or operation is unknown', async () => {
    verify.mockReturnValue({ ok: true, policy: {}, policy_digest: 'pd' });
    for (const boot of [
      { catalogue: null },
      { target: null },
      { artifact_manifest_digest: null },
    ]) {
      await expect(
        gate({}, boot).admitRestricted(httpContext({ method: 'GET' })),
      ).rejects.toThrow();
      expect(warn).toHaveBeenLastCalledWith(
        'release_authority_denied_total{reason=DEPLOYMENT_IDENTITY_UNKNOWN}',
      );
    }
    await expect(
      gate({}).admitRestricted(httpContext({ method: 'GET' })),
    ).rejects.toThrow();
    expect(warn).toHaveBeenLastCalledWith(
      'release_authority_denied_total{reason=NOT_CATALOGUED}',
    );
  });

  it('records an unresolved execution identity as its own reason exactly once', async () => {
    const store = { snapshot: jest.fn(), generation: jest.fn() };
    const req = { [KEY]: { manifest_digest: null, operation_id: 'op.read' } };
    await expect(
      gate(store).completeAdmission(httpContext(req)),
    ).rejects.toMatchObject({ status: 503 });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      'release_authority_denied_total{reason=EXECUTION_IDENTITY_UNRESOLVED}',
    );
    expect(store.snapshot).not.toHaveBeenCalled();
  });

  it('denies when the cohort assignments cannot be read after authentication', async () => {
    verify.mockReturnValue({ ok: true, policy: {}, policy_digest: 'pd' });
    const store = {
      snapshot: jest
        .fn()
        .mockResolvedValue({ manifests: [], now: new Date(), generation: 1n }),
      cohortAssignments: jest.fn().mockRejectedValue(new Error('db')),
    };
    const req = {
      user: { tenant_id: 'tenant-1', school_id: 'school-1' },
      [KEY]: { manifest_digest: null, operation_id: 'op.read' },
    };
    const definition: ExecutionBoundaryDefinition = {
      operation_id: 'op.read',
      kind: 'HTTP',
      scope_kind: 'SCHOOL',
      authentication: 'USER',
      dependencies: [],
      resolve: async () => ({
        scope: {
          kind: 'SCHOOL',
          tenant_id: 'tenant-1',
          leaf_school_id: 'school-1',
        },
        surface_channel: { surface: 'PORTAL', channel: 'web-production' },
        authentication: 'USER',
        checks: 'PERMITTED',
      }),
    };
    await expect(
      gate(store, {
        execution: { definitions: new Map([[handler, definition]]) },
      }).completeAdmission(httpContext(req)),
    ).rejects.toThrow();
    expect(store.cohortAssignments).toHaveBeenCalledWith(
      expect.any(String),
      'tenant-1',
      'school-1',
    );
    expect(warn).toHaveBeenLastCalledWith(
      'release_authority_denied_total{reason=AUTHORITY_STORE_UNAVAILABLE}',
    );
  });
});
