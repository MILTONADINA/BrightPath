import {
  LEGACY_PROGRESSION_ROUTES,
  LegacyProgressionReleaseGuard,
  admitLegacyProgressionRequest,
  isLegacyTransitionStatus,
  legacyRouteFor,
  releaseOperationDisabled,
} from './legacy-progression-release.guard';

const none = new Set<never>();
const req = (method: string, path: string, body?: unknown) => ({
  method,
  route: { path },
  body,
});

describe('legacy progression release guard', () => {
  it('raises the registered disabled response flagged as proven no-effect and not serialized', () => {
    const e = releaseOperationDisabled();
    expect(e.code).toBe('RELEASE.OPERATION.DISABLED');
    expect((e as unknown as { provenNoEffect: boolean }).provenNoEffect).toBe(
      true,
    );
    expect(Object.keys(e)).not.toContain('provenNoEffect');
  });

  describe('legacyRouteFor', () => {
    it.each(
      LEGACY_PROGRESSION_ROUTES.map(
        (r) => [r.method, r.suffix, r.operation] as const,
      ),
    )('recognises %s %s', (method, suffix, operation) => {
      expect(
        legacyRouteFor(method.toLowerCase(), `/api/v1${suffix}`)?.operation,
      ).toBe(operation);
    });

    it('matches on method as well as path', () => {
      expect(legacyRouteFor('GET', '/x/enrollments/promote')).toBeUndefined();
      expect(legacyRouteFor('POST', '/x/enrollments/withdraw')).toBeUndefined();
    });
  });

  describe('isLegacyTransitionStatus', () => {
    it.each(['graduated', ' Transferred ', 'PROMOTED', 'completed', 'alumni'])(
      'flags %p',
      (status) => {
        expect(isLegacyTransitionStatus({ status })).toBe(true);
      },
    );

    it.each([
      undefined,
      null,
      'x',
      5,
      [],
      { status: 7 },
      { status: 'active' },
      {},
    ])('does not flag %p', (body) => {
      expect(isLegacyTransitionStatus(body)).toBe(false);
    });
  });

  describe('admitLegacyProgressionRequest', () => {
    it.each(
      LEGACY_PROGRESSION_ROUTES.filter((r) => r.method === 'POST').map(
        (r) => r.suffix,
      ),
    )('refuses POST %s while the operation is not enabled', (suffix) => {
      expect(() =>
        admitLegacyProgressionRequest(req('POST', `/api${suffix}`), none),
      ).toThrow(
        expect.objectContaining({ code: 'RELEASE.OPERATION.DISABLED' }),
      );
    });

    it('admits a route only when its own operation is enabled', () => {
      const enabled = new Set(['LEGACY_ENROLLMENT_PROMOTE']) as never;
      expect(
        admitLegacyProgressionRequest(
          req('POST', '/e/enrollments/promote'),
          enabled,
        ),
      ).toBe(true);
      expect(() =>
        admitLegacyProgressionRequest(
          req('POST', '/e/enrollments/batch-promote'),
          enabled,
        ),
      ).toThrow();
    });

    it('lets a non-transition student status write through but refuses a graduation', () => {
      const path = '/students/:id/status';
      expect(
        admitLegacyProgressionRequest(
          req('PATCH', path, { status: 'active' }),
          none,
        ),
      ).toBe(true);
      expect(() =>
        admitLegacyProgressionRequest(
          req('PATCH', path, { status: 'graduated' }),
          none,
        ),
      ).toThrow();
      const enabled = new Set(['LEGACY_STUDENT_STATUS_TRANSITION']) as never;
      expect(
        admitLegacyProgressionRequest(
          req('PATCH', path, { status: 'graduated' }),
          enabled,
        ),
      ).toBe(true);
    });

    it('treats an unresolved PATCH as the student status write and fails closed otherwise', () => {
      expect(() =>
        admitLegacyProgressionRequest(
          { method: 'patch', body: { status: 'alumni' } },
          none,
        ),
      ).toThrow();
      expect(
        admitLegacyProgressionRequest(
          { method: 'PATCH', body: { status: 'active' } },
          none,
        ),
      ).toBe(true);
      expect(() =>
        admitLegacyProgressionRequest({ method: 'POST' }, none),
      ).toThrow();
      expect(() => admitLegacyProgressionRequest({}, none)).toThrow();
      expect(() =>
        admitLegacyProgressionRequest(undefined as never, none),
      ).toThrow();
    });

    it('defaults to the release-enabled operation set (none of the legacy rows is enabled)', () => {
      expect(() =>
        admitLegacyProgressionRequest(req('POST', '/e/enrollments/promote')),
      ).toThrow();
    });
  });

  describe('LegacyProgressionReleaseGuard', () => {
    const ctx = (type: string, request: unknown) =>
      ({
        getType: () => type,
        switchToHttp: () => ({ getRequest: () => request }),
      }) as never;

    it('does not interfere outside http contexts', () => {
      expect(
        new LegacyProgressionReleaseGuard().canActivate(ctx('rpc', undefined)),
      ).toBe(true);
    });

    it('refuses a legacy http request before any domain read', () => {
      expect(() =>
        new LegacyProgressionReleaseGuard().canActivate(
          ctx('http', req('POST', '/e/enrollments/promote')),
        ),
      ).toThrow(
        expect.objectContaining({ code: 'RELEASE.OPERATION.DISABLED' }),
      );
    });
  });
});
