import { ExecutionContext } from '@nestjs/common';
import { createHash } from 'node:crypto';
import {
  ENABLED_PRIVACY_INCIDENT_OPERATIONS,
  PrivacyIncidentCapabilitySource,
  PrivacyIncidentProfileGuard,
  SecurityOperationsIncidentsHelper,
  requireIncidentIdempotencyKey,
} from './security-operations-incidents.helper';
import { ErrorCode } from '../common/errors/error-codes';

const refusalOf = (e: unknown) =>
  (
    e as { getResponse(): { code?: string; details?: { refusal?: string } } }
  ).getResponse();

describe('PrivacyIncidentProfileGuard', () => {
  it('denies every operation, declared or not, with a disabled-operation response', () => {
    const ctx = {
      getHandler: () => 'h',
      getClass: () => 'c',
    } as unknown as ExecutionContext;
    for (const id of [undefined, 'privacy_incident.register.report']) {
      const reflector = { getAllAndOverride: jest.fn().mockReturnValue(id) };
      const guard = new PrivacyIncidentProfileGuard(reflector as never);
      expect(() => guard.canActivate(ctx)).toThrow();
      expect(reflector.getAllAndOverride).toHaveBeenCalledWith(
        'privacyIncidentOperation',
        ['h', 'c'],
      );
    }
  });
});

describe('requireIncidentIdempotencyKey', () => {
  it('accepts either header, the first array element, and rejects blank or oversized keys', () => {
    expect(requireIncidentIdempotencyKey('k1', undefined)).toBe('k1');
    expect(requireIncidentIdempotencyKey(undefined, 'legacy')).toBe('legacy');
    expect(requireIncidentIdempotencyKey(['a', 'b'], undefined)).toBe('a');
    for (const bad of ['   ', 'x'.repeat(256), undefined]) {
      expect(() => requireIncidentIdempotencyKey(bad, undefined)).toThrow();
    }
  });
});

describe('SecurityOperationsIncidentsHelper guarded branches', () => {
  const row = (over: object = {}) => ({
    id: 'inc1',
    version: 2,
    state: 'TRIAGE',
    tracked_items: {},
    item_exceptions: {},
    ...over,
  });

  function build(prismaOver: Record<string, unknown> = {}, allowed = true) {
    const prisma = {
      privacy_incidents: {
        findUnique: jest.fn(),
        updateMany: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      privacy_incident_events: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      privacy_incident_access_grants: { findUnique: jest.fn() },
      $transaction: jest.fn(),
      ...prismaOver,
    };
    const helper = new SecurityOperationsIncidentsHelper(
      prisma as never,
      { has: jest.fn().mockReturnValue(allowed) } as never,
    );
    return { prisma, helper };
  }

  it('report: the same intent for a different reporter or summary is refused', async () => {
    const { prisma, helper } = build();
    prisma.privacy_incidents.findUnique.mockResolvedValue({
      id: 'i',
      version: 1,
      state: 'REPORTED',
      reported_by: 'other',
      summary: 's',
    });
    await expect(
      helper.report('u1', { intent_id: 'x', summary: 's' } as never, 'k'),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_ALREADY_EXISTS });
    prisma.privacy_incidents.findUnique.mockResolvedValue({
      id: 'i',
      version: 1,
      state: 'REPORTED',
      reported_by: 'u1',
      summary: 's',
    });
    await expect(
      helper.report('u1', { intent_id: 'x', summary: 's' } as never, 'k'),
    ).resolves.toEqual({ id: 'i', version: 1, state: 'REPORTED' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('setItem: stale base version and closed incidents are refused and recorded', async () => {
    const { prisma, helper } = build();
    jest
      .spyOn(helper as never, 'authorize' as never)
      .mockResolvedValue(row() as never);
    const dto = { baseVersion: 1, item: 'notify', status: 'DONE' } as never;
    const stale = await helper.setItem('u1', 'inc1', dto, 'k').catch((e) => e);
    expect(
      refusalOf(stale).details?.refusal ??
        (stale as { details?: { refusal?: string } }).details?.refusal,
    ).toBeDefined();
    expect(
      prisma.privacy_incident_events.create.mock.calls[0][0].data,
    ).toMatchObject({
      kind: 'REFUSAL',
      refusal_code: 'STATE_CONFLICT',
      incident_id: 'inc1',
      actor_id: 'u1',
    });
    (helper as unknown as { authorize: jest.Mock }).authorize.mockResolvedValue(
      row({ state: 'CLOSED' }),
    );
    await expect(
      helper.setItem(
        'u1',
        'inc1',
        { ...(dto as object), baseVersion: 2 } as never,
        'k2',
      ),
    ).rejects.toBeDefined();
    expect(
      prisma.privacy_incident_events.create.mock.calls[1][0].data.refusal_code,
    ).toBe('TRANSITION_NOT_ALLOWED');
  });

  it('recordDecision: needs the decision capability, the current version and the decision state', async () => {
    const denied = build({}, false);
    await expect(
      denied.helper.recordDecision('u1', 'inc1', {} as never, 'k'),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    const { prisma, helper } = build();
    jest
      .spyOn(helper as never, 'authorize' as never)
      .mockResolvedValue(row() as never);
    await expect(
      helper.recordDecision('u1', 'inc1', { baseVersion: 1 } as never, 'k'),
    ).rejects.toBeDefined();
    await expect(
      helper.recordDecision('u1', 'inc1', { baseVersion: 2 } as never, 'k2'),
    ).rejects.toBeDefined();
    expect(
      prisma.privacy_incident_events.create.mock.calls.map(
        (c) => c[0].data.refusal_code,
      ),
    ).toEqual(['STATE_CONFLICT', 'TRANSITION_NOT_ALLOWED']);
  });

  it('commit: a lost optimistic write is a state conflict and writes no event', async () => {
    const { prisma, helper } = build();
    jest
      .spyOn(helper as never, 'authorize' as never)
      .mockResolvedValue(row({ tracked_items: {} }) as never);
    const tx = {
      privacy_incidents: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        findUniqueOrThrow: jest.fn(),
      },
      privacy_incident_events: { create: jest.fn() },
    };
    prisma.$transaction.mockImplementation((fn: (t: unknown) => unknown) =>
      fn(tx),
    );
    await expect(
      helper.setItem(
        'u1',
        'inc1',
        { baseVersion: 2, item: 'notify', status: 'DONE' } as never,
        'k',
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PRIVACY_INCIDENT_STATE_CONFLICT,
    });
    expect(tx.privacy_incidents.updateMany.mock.calls[0][0].where).toEqual({
      id: 'inc1',
      version: 2,
    });
    expect(tx.privacy_incident_events.create).not.toHaveBeenCalled();
  });

  it('issueGrant: refuses unknown incidents and school-content grants, replays a known intent', async () => {
    const { prisma, helper } = build();
    prisma.privacy_incidents.findUnique.mockResolvedValue(null);
    await expect(
      helper.issueGrant(
        'u1',
        'inc1',
        { purposes: ['VIEW_INCIDENT'], intent_id: 'g1' } as never,
        'k',
      ),
    ).rejects.toBeDefined();
    prisma.privacy_incidents.findUnique.mockResolvedValue(row());
    await expect(
      helper.issueGrant(
        'u1',
        'inc1',
        { purposes: ['READ_SCHOOL_CONTENT'], intent_id: 'g1' } as never,
        'k',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PRIVACY_INCIDENT_GRANT_INVALID });
    const dto = {
      purposes: ['VIEW_INCIDENT'],
      intent_id: 'g1',
      grantee_id: 'p',
    } as never;
    prisma.privacy_incident_events.findFirst.mockResolvedValue({
      request_digest: 'match',
    });
    await expect(
      helper.issueGrant('u1', 'inc1', dto, 'k'),
    ).rejects.toMatchObject({
      code: ErrorCode.PRIVACY_INCIDENT_IDEMPOTENCY_CONFLICT,
    });
  });

  const digestOf = (v: unknown) =>
    createHash('sha256').update(JSON.stringify(v)).digest('hex');

  it('issueGrant: a replay with the same digest returns the grant already issued', async () => {
    const { prisma, helper } = build();
    prisma.privacy_incidents.findUnique.mockResolvedValue(row());
    const dto = {
      purposes: ['VIEW_INCIDENT'],
      intent_id: 'g1',
      grantee_id: 'p',
    } as never;
    prisma.privacy_incident_events.findFirst.mockResolvedValue({
      request_digest: digestOf(dto),
    });
    const expiresAt = new Date('2026-12-01');
    prisma.privacy_incident_access_grants.findUnique.mockResolvedValue({
      id: 'g-1',
      expires_at: expiresAt,
    });
    await expect(helper.issueGrant('u1', 'inc1', dto, 'k')).resolves.toEqual({
      grantId: 'g-1',
      expiresAt,
    });
    expect(
      prisma.privacy_incident_access_grants.findUnique,
    ).toHaveBeenCalledWith({ where: { intent_id: 'g1' } });
  });

  it('setItem: a replayed key returns the current view without writing', async () => {
    const { prisma, helper } = build();
    jest
      .spyOn(helper as never, 'authorize' as never)
      .mockResolvedValue(
        row({
          harm: 'UNCERTAIN',
          clock_origin_at: new Date(),
          reported_by: 'u',
          created_at: new Date(),
          updated_at: new Date(),
        }) as never,
      );
    const dto = { baseVersion: 2, item: 'notify', status: 'DONE' } as never;
    prisma.privacy_incident_events.findFirst.mockResolvedValue({
      request_digest: digestOf(dto),
    });
    await expect(helper.setItem('u1', 'inc1', dto, 'k')).resolves.toBeDefined();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('records the lawful exception reference for an excepted item', async () => {
    const { prisma, helper } = build();
    jest
      .spyOn(helper as never, 'authorize' as never)
      .mockResolvedValue(row() as never);
    const tx = {
      privacy_incidents: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest.fn().mockResolvedValue(row()),
      },
      privacy_incident_events: { create: jest.fn() },
    };
    prisma.$transaction.mockImplementation((fn: (t: unknown) => unknown) =>
      fn(tx),
    );
    await helper
      .setItem(
        'u1',
        'inc1',
        {
          baseVersion: 2,
          item: 'notify',
          status: 'LAWFULLY_EXCEPTED',
          exception_ref: 'ex-1',
        } as never,
        'k',
      )
      .catch(() => undefined);
    expect(
      tx.privacy_incidents.updateMany.mock.calls[0][0].data.item_exceptions,
    ).toEqual({ notify: 'ex-1' });
  });

  it('the capability source is deny-by-default and an admitted operation passes the guard', () => {
    expect(
      new PrivacyIncidentCapabilitySource().has(
        'u1',
        'privacy_incident.grant.issue' as never,
      ),
    ).toBe(false);
    const ctx = {
      getHandler: () => 'h',
      getClass: () => 'c',
    } as unknown as ExecutionContext;
    const guard = new PrivacyIncidentProfileGuard({
      getAllAndOverride: () => 'op.test',
    } as never);
    (ENABLED_PRIVACY_INCIDENT_OPERATIONS as Set<string>).add('op.test');
    try {
      expect(guard.canActivate(ctx)).toBe(true);
    } finally {
      (ENABLED_PRIVACY_INCIDENT_OPERATIONS as Set<string>).delete('op.test');
    }
  });
});
