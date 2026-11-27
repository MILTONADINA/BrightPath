jest.mock('./lifecycle-boundary.helper', () => ({
  ...jest.requireActual('./lifecycle-boundary.helper'),
  resolveBoundaryPrincipal: jest.fn(),
  loadLifecycleBoundaryState: jest.fn().mockResolvedValue({}),
  evaluateLifecycleBoundary: jest.fn(),
  auditBoundaryDecision: jest.fn().mockResolvedValue(undefined),
  retainedUseAuthorized: jest.fn(),
}));

import {
  LifecycleBoundary,
  LifecycleBoundaryGuard,
} from './lifecycle-boundary.guard';
import {
  auditBoundaryDecision,
  evaluateLifecycleBoundary,
  resolveBoundaryPrincipal,
} from './lifecycle-boundary.helper';
import { IS_PUBLIC_KEY } from '../auth/public.decorator';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../common/decorators/release-authority-probe.decorator';

const principal = resolveBoundaryPrincipal as jest.Mock;
const evaluate = evaluateLifecycleBoundary as jest.Mock;

function guard(flags: { public?: boolean; probe?: boolean } = {}) {
  const reflector: any = {
    getAllAndOverride: jest.fn((key: unknown) =>
      key === IS_PUBLIC_KEY
        ? flags.public
        : key === RELEASE_AUTHORITY_PROBE_KEY
          ? flags.probe
          : undefined,
    ),
  };
  return new LifecycleBoundaryGuard(reflector, {} as any);
}
const ctx = (type = 'http'): any => ({
  getType: () => type,
  getHandler: () => 'h',
  getClass: () => 'c',
  switchToHttp: () => ({ getRequest: () => ({}) }),
});

beforeEach(() => jest.clearAllMocks());

describe('LifecycleBoundary decorator', () => {
  it('rejects a malformed operation id at definition time', () => {
    expect(() => LifecycleBoundary('not valid')).toThrow(
      'Invalid lifecycle operation id',
    );
    expect(() => LifecycleBoundary('lower_case')).toThrow(
      'Invalid lifecycle operation id',
    );
  });

  it('rejects an unknown retained class so a typo cannot widen the allowlist', () => {
    expect(() => LifecycleBoundary('OP_ONE', 'nonsense' as any)).toThrow(
      'Unknown retained lifecycle path class',
    );
  });
});

describe('LifecycleBoundaryGuard', () => {
  it('passes non-http, public and probe contexts without resolving a principal', async () => {
    await expect(guard().canActivate(ctx('rpc'))).resolves.toBe(true);
    await expect(guard({ public: true }).canActivate(ctx())).resolves.toBe(
      true,
    );
    await expect(guard({ probe: true }).canActivate(ctx())).resolves.toBe(true);
    expect(principal).not.toHaveBeenCalled();
  });

  it('lets an unresolved principal through', async () => {
    principal.mockResolvedValue(null);
    await expect(guard().canActivate(ctx())).resolves.toBe(true);
  });

  it('lets a tenantless platform principal through an unmarked route', async () => {
    principal.mockResolvedValue({ userId: 'op', tenantId: null });
    await expect(guard().canActivate(ctx())).resolves.toBe(true);
    expect(evaluate).not.toHaveBeenCalled();
  });

  it('denies a cancelled tenant with the cancellation code and audits the denial', async () => {
    principal.mockResolvedValue({
      userId: 'u1',
      tenantId: 't1',
      lifecycle: 'cancelled',
    });
    evaluate.mockReturnValue({
      verdict: 'blocked',
      boundary: 'cancellation',
      boundaryId: 'b1',
    });
    await expect(guard().canActivate(ctx())).rejects.toMatchObject({
      response: { code: 'TENANT.SERVICE.CANCELLED' },
      details: { boundary: 'cancellation' },
    });
    expect(auditBoundaryDecision).toHaveBeenCalledWith(
      expect.anything(),
      't1',
      'u1',
      expect.any(String),
      expect.objectContaining({ verdict: 'deny', boundary: 'cancellation' }),
    );
  });
});
