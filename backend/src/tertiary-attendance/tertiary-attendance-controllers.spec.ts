import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { TertiaryAttendanceCaptureController } from './tertiary-attendance-capture.controller';
import { TertiaryAttendanceEvidenceController } from './tertiary-attendance-evidence.controller';
import { TertiaryAttendanceSessionsController } from './tertiary-attendance-sessions.controller';

/**
 * The attendance controllers build the actor from the authenticated request
 * only (JWT tenant/subject + guard scope), refuse a missing Idempotency-Key or
 * an out-of-scope school before the service is reached, and return the
 * service's answer unchanged.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';
const ACTOR = '66666666-6666-4666-8666-666666666666';
const KEY = 'idem-key-0001';

const req = {
  user: { sub: ACTOR, tenant_id: TENANT },
  organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
  authorizedRoles: ['lecturer'],
  authorizedRoleRows: [{ role: 'lecturer', organization_id: SCHOOL }],
} as never;

function stub() {
  const calls: Array<{ method: string; args: unknown[] }> = [];
  const sentinel = { ok: true };
  const svc = new Proxy(
    {},
    {
      get:
        (_t, method: string) =>
        (...args: unknown[]) => {
          calls.push({ method, args });
          return sentinel;
        },
    },
  ) as never;
  return { calls, sentinel, svc };
}

describe('TertiaryAttendanceCaptureController', () => {
  const methods = [
    'submitSignal',
    'commitRecord',
    'correctRecord',
    'writeRemark',
  ] as const;

  it.each(methods)('%s forwards a request-derived actor', (m) => {
    const { calls, sentinel, svc } = stub();
    const ctrl = new TertiaryAttendanceCaptureController(svc);
    const dto = { tenant_id: 'client' } as never;
    expect(ctrl[m](req, 'session-1', dto, KEY, undefined)).toBe(sentinel);
    expect(calls).toEqual([
      {
        method: m,
        args: [
          expect.objectContaining({
            tenantId: TENANT,
            actorId: ACTOR,
            scope: { tenantWide: false, organizationIds: [SCHOOL] },
          }),
          'session-1',
          dto,
        ],
      },
    ]);
  });

  it.each(methods)('%s accepts the legacy key header', (m) => {
    const { calls, svc } = stub();
    new TertiaryAttendanceCaptureController(svc)[m](
      req,
      's',
      {} as never,
      undefined,
      KEY,
    );
    expect(calls).toHaveLength(1);
  });

  it.each(methods)('%s refuses a missing key before the service', (m) => {
    const { calls, svc } = stub();
    const ctrl = new TertiaryAttendanceCaptureController(svc);
    expect(() => ctrl[m](req, 's', {} as never, undefined, undefined)).toThrow(
      BadRequestException,
    );
    expect(calls).toHaveLength(0);
  });
});

describe('TertiaryAttendanceSessionsController', () => {
  const inScope = { organization_id: SCHOOL } as never;
  const outOfScope = { organization_id: OTHER } as never;
  const invoke = (ctrl: TertiaryAttendanceSessionsController, body: never) => [
    () => ctrl.draft(req, body, KEY),
    () => ctrl.publish(req, 'batch-1', body, KEY),
    () => ctrl.list(req, body),
    () => ctrl.correct(req, 'session-1', body, KEY),
    () => ctrl.roster(req, 'session-1', body),
  ];

  it('forwards a school-scoped actor for every route', () => {
    const { calls, sentinel, svc } = stub();
    const ctrl = new TertiaryAttendanceSessionsController(svc);
    for (const call of invoke(ctrl, inScope)) expect(call()).toBe(sentinel);
    expect(calls.map((c) => c.method)).toEqual([
      'draftBatch',
      'publishBatch',
      'listSessions',
      'correctSession',
      'openRoster',
    ]);
    for (const c of calls) {
      expect(c.args[0]).toMatchObject({
        scope: { tenantId: TENANT, organizationId: SCHOOL },
        actorId: ACTOR,
      });
    }
  });

  it('refuses a school outside the caller scope on every route', () => {
    const { calls, svc } = stub();
    const ctrl = new TertiaryAttendanceSessionsController(svc);
    for (const call of invoke(ctrl, outOfScope)) {
      expect(call).toThrow(ForbiddenException);
    }
    expect(calls).toHaveLength(0);
  });
});

describe('TertiaryAttendanceEvidenceController', () => {
  it('forwards the evidence actor and key on every route', () => {
    const { calls, sentinel, svc } = stub();
    const ctrl = new TertiaryAttendanceEvidenceController(svc);
    const dto = {} as never;
    const results = [
      ctrl.issueQrChallenge(req, 'session-1', dto, KEY),
      ctrl.submitQrResponse(req, 'challenge-1', dto, KEY),
      ctrl.submitNfcBatch(req, dto, KEY),
      ctrl.revokeNfcCard(req, 'card-1', dto, KEY),
      ctrl.enrolBiometric(req, dto, KEY),
      ctrl.matchBiometric(req, dto, KEY),
    ];
    expect(results.every((r) => r === sentinel)).toBe(true);
    expect(calls.map((c) => c.method)).toEqual([
      'issueQrChallenge',
      'submitQrResponse',
      'submitNfcBatch',
      'revokeNfcCard',
      'enrolBiometric',
      'matchBiometric',
    ]);
    for (const c of calls) {
      expect(c.args[0]).toEqual({
        actorId: ACTOR,
        tenantId: TENANT,
        roles: ['lecturer'],
        roleScope: { tenantWide: false, organizationIds: [SCHOOL] },
      });
      expect(c.args[c.args.length - 1]).toBe(KEY);
    }
  });

  it('refuses an unauthenticated request before the service', () => {
    const { calls, svc } = stub();
    const ctrl = new TertiaryAttendanceEvidenceController(svc);
    expect(() => ctrl.submitNfcBatch({} as never, {} as never, KEY)).toThrow();
    expect(calls).toHaveLength(0);
  });
});
