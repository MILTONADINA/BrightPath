import { Prisma } from '@prisma/client';
import {
  PrismaTertiaryAttendancePolicies,
  RefusingAttendanceApprovers,
} from './tertiary-attendance-prisma-policy.helper';
import {
  transitionPolicy,
  type AttendancePolicyPublication,
} from './tertiary-attendance-policy.helper';
import {
  database,
  scope,
  instant,
} from './tertiary-attendance-prisma-components.spec-helper';

const input: AttendancePolicyPublication = {
  family: 'attendance_session',
  version: 1,
  expectedPriorVersion: null,
  actorId: 'actor-1',
  subjectId: 'author-1',
  intentId: 'policy-1',
  reason: 'Reviewed',
  effectiveFromIso: instant.toISOString(),
  effectiveToIso: null,
  evidence: { provenance: 'review-1' },
  body: { draft: ['published'] },
};
const policy: Prisma.tertiary_policy_versionsGetPayload<Record<string, never>> =
  {
    id: 'policy-1',
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    policy_kind: input.family,
    version_no: 1,
    status: 'published',
    body: { draft: ['published'] },
    published_by: input.actorId,
    intent_id: input.intentId,
    created_at: instant,
  };
const metadata: Prisma.attendance_policy_publicationsGetPayload<
  Record<string, never>
> = {
  policy_id: policy.id,
  tenant_id: scope.tenantId,
  organization_id: scope.organizationId,
  family: input.family,
  version: 1,
  actor_id: input.actorId,
  subject_id: input.subjectId,
  reason: input.reason,
  effective_from: instant,
  effective_to: null,
  evidence: { provenance: 'review-1' },
  intent_id: input.intentId,
  created_at: instant,
};
const approvers = { isNamedApprover: jest.fn().mockResolvedValue(true) };
function setup() {
  const db = database();
  const replay = jest
    .spyOn(db.attendance_policy_publications, 'findFirst')
    .mockResolvedValue(null);
  const current = jest
    .spyOn(db.tertiary_policy_versions, 'findFirst')
    .mockResolvedValue(null);
  const create = jest
    .spyOn(db.tertiary_policy_versions, 'create')
    .mockResolvedValue(policy);
  const provenance = jest
    .spyOn(db.attendance_policy_publications, 'create')
    .mockResolvedValue(metadata);
  const update = jest
    .spyOn(db.tertiary_policy_versions, 'updateMany')
    .mockResolvedValue({ count: 1 });
  return {
    db,
    replay,
    current,
    create,
    provenance,
    update,
    store: new PrismaTertiaryAttendancePolicies(db, approvers),
  };
}

describe('Attendance institution-published policies (A1-A4; unbound)', () => {
  it('refuses an unnamed approver and self approval before any query', async () => {
    const { db } = setup();
    const store = new PrismaTertiaryAttendancePolicies(
      db,
      new RefusingAttendanceApprovers(),
    );
    await expect(store.publish(scope, input)).rejects.toThrow(
      'name an approver',
    );
    await expect(
      store.publish(scope, { ...input, subjectId: input.actorId }),
    ).rejects.toThrow('Self');
    const prompt = {
      family: input.family,
      organizationId: scope.organizationId,
    };
    await expect(store.publish(scope, input)).rejects.toMatchObject({
      code: 'TERTIARY.POLICY.MISSING',
      response: expect.objectContaining({
        details: { action: 'invite_and_name_approver', ...prompt },
      }),
    });
    await expect(
      store.publish(scope, { ...input, subjectId: input.actorId }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        details: { action: 'ask_another_approver', ...prompt },
      }),
    });
    expect(db.$queryRaw).not.toHaveBeenCalled();
  });

  it('parses only explicit known transitions without inventing defaults', () => {
    expect(transitionPolicy(null)).toBeNull();
    expect(transitionPolicy([])).toBeNull();
    expect(transitionPolicy('draft')).toBeNull();
    expect(transitionPolicy({ invented: [] })).toBeNull();
    expect(transitionPolicy({ draft: 'published' })).toBeNull();
    expect(transitionPolicy({ draft: ['invented'] })).toBeNull();
    expect(transitionPolicy({ draft: ['draft'] })).toBeNull();
    expect(transitionPolicy({ draft: ['published', 'published'] })).toBeNull();
    expect(transitionPolicy({})).toEqual({});
    expect(transitionPolicy(input.body)).toEqual(input.body);
  });

  it('rejects malformed publication input before a transaction', async () => {
    const { store, db } = setup();
    const invalid: AttendancePolicyPublication[] = [
      { ...input, version: 0 },
      { ...input, version: 1.5 },
      { ...input, expectedPriorVersion: 2 },
      { ...input, actorId: '' },
      { ...input, subjectId: '' },
      { ...input, reason: ' ' },
      { ...input, intentId: ' ' },
      { ...input, evidence: { provenance: '' } },
      { ...input, effectiveFromIso: 'bad' },
      { ...input, effectiveToIso: 'bad' },
      { ...input, effectiveToIso: input.effectiveFromIso },
      { ...input, body: { draft: ['draft'] } },
    ];
    for (const request of invalid)
      await expect(store.publish(scope, request)).rejects.toThrow();
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('creates publication, provenance and attributable audit in the same transaction', async () => {
    const { store, db, create, provenance } = setup();
    expect(await store.publish(scope, input)).toEqual({
      id: policy.id,
      version_no: 1,
    });
    expect(db.$queryRaw).toHaveBeenCalledWith(
      expect.objectContaining({
        values: [scope.tenantId, scope.organizationId],
      }),
    );
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        published_by: input.actorId,
        body: input.body,
      }),
    });
    expect(provenance).toHaveBeenCalledWith({
      data: expect.objectContaining({
        subject_id: input.subjectId,
        actor_id: input.actorId,
        effective_from: instant,
        reason: input.reason,
      }),
    });
    expect(db.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          user_id: input.actorId,
          action: 'tertiary_attendance.policy.published',
        }),
      }),
    );
  });

  it('replays original identity across supersession and rejects changed actor, body or reason', async () => {
    const { store, replay, current, create } = setup();
    replay.mockResolvedValue(metadata);
    current.mockResolvedValue({ ...policy, status: 'superseded' });
    expect(await store.publish(scope, input)).toEqual({
      id: policy.id,
      version_no: 1,
    });
    expect(create).not.toHaveBeenCalled();
    await expect(
      store.publish(scope, { ...input, actorId: 'actor-2' }),
    ).rejects.toThrow();
    await expect(
      store.publish(scope, { ...input, body: {} }),
    ).rejects.toThrow();
    await expect(
      store.publish(scope, { ...input, reason: 'Changed' }),
    ).rejects.toThrow();
    await expect(
      store.publish(scope, {
        ...input,
        effectiveFromIso: '2027-02-02T08:00:00.000Z',
      }),
    ).rejects.toThrow();
    await expect(
      store.publish(scope, {
        ...input,
        effectiveToIso: '2027-03-01T00:00:00.000Z',
      }),
    ).rejects.toThrow();
    current.mockResolvedValue(null);
    await expect(store.publish(scope, input)).rejects.toThrow();
  });

  it('refuses foreign school and stale heads, CAS loss and failed audit', async () => {
    const { store, db, current, update } = setup();
    jest.spyOn(db, '$queryRaw').mockResolvedValueOnce([]);
    await expect(store.publish(scope, input)).rejects.toThrow('Not found');
    current.mockResolvedValue(policy);
    await expect(store.publish(scope, input)).rejects.toThrow();
    const next = {
      ...input,
      version: 2,
      expectedPriorVersion: 1,
      effectiveToIso: '2027-03-01T00:00:00.000Z',
    };
    update.mockResolvedValueOnce({ count: 0 });
    await expect(store.publish(scope, next)).rejects.toThrow();
    await store.publish(scope, next);
    expect(update).toHaveBeenCalledWith({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        id: policy.id,
        status: 'published',
        version_no: 1,
      },
      data: { status: 'superseded' },
    });
    jest
      .spyOn(db.audit_logs, 'create')
      .mockRejectedValueOnce(new Error('audit unavailable'));
    await expect(store.publish(scope, next)).rejects.toThrow(
      'audit unavailable',
    );
  });

  it('permits other institution-supplied families without supplying values', async () => {
    const { store } = setup();
    await expect(
      store.publish(scope, {
        ...input,
        family: 'attendance_qr',
        body: { lifetimeSeconds: 12 },
      }),
    ).resolves.toEqual({ id: policy.id, version_no: 1 });
  });

  it('reads only an exact pinned policy, never the current head', async () => {
    const { store, db, current } = setup();
    const pin = jest
      .spyOn(db.course_session_policy_pins, 'findFirst')
      .mockResolvedValue(null);
    expect(await store.sessionTransitionPolicy(scope, 'session-1')).toBeNull();
    pin.mockResolvedValue({
      id: 'pin-1',
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      session_id: 'session-1',
      family: input.family,
      policy_id: policy.id,
      policy_version: 1,
      created_at: instant,
    });
    expect(await store.sessionTransitionPolicy(scope, 'session-1')).toBeNull();
    current.mockResolvedValue({ ...policy, status: 'superseded' });
    expect(await store.sessionTransitionPolicy(scope, 'session-1')).toEqual(
      input.body,
    );
    expect(current).toHaveBeenLastCalledWith({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        id: policy.id,
        version_no: 1,
        policy_kind: input.family,
      },
    });
  });
});
