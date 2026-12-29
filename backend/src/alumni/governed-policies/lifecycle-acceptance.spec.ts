import { filterException } from '../../common/filters/error-envelope.fixture';
import { AlumniFeedbackGrantsService } from './feedback-grants.service';
import { REFUSED_ALUMNI_POLICY_PORTS } from './governed-policy.ports';
import {
  ACTOR,
  APPROVER,
  CHOICE,
  EVIDENCE,
  NOW,
  VALUES,
  fixture,
} from './governed-policy.spec-helper';
import { AlumniQuietHoursService } from './quiet-hours.service';

const refused = (p: Promise<unknown>, code: string) =>
  expect(p).rejects.toMatchObject({ response: { code } });
const caught = (p: Promise<unknown>): Promise<unknown> =>
  p.then(
    () => {
      throw new Error('expected a refusal');
    },
    (error: unknown) => error,
  );
const SCHOOL_B = { ...ACTOR, organizationId: 'school-b' };
const TENANT_B = { ...ACTOR, tenantId: 'tenant-b' };
const publishInput = (proposalId: string, over: object = {}) => ({
  ...EVIDENCE,
  intentId: 'idem-0002',
  proposalId,
  expectedVersion: 0,
  ...over,
});

describe('AC1 approver path', () => {
  const PROMPT = {
    prompt: 'INVITE_AND_NAME_APPROVER',
    family: 'alumni.quiet_hours',
    organizationId: ACTOR.organizationId,
  };

  it('AC1 a one-person school is refused on publication only, with what the screen needs', async () => {
    const f = fixture(),
      service = new AlumniQuietHoursService(f.deps);
    const draft = await service.propose(ACTOR, { ...EVIDENCE, ...VALUES });
    f.ports.isNamedApprover.mockResolvedValue(false);
    const answer = filterException(
      await caught(service.publish(ACTOR, publishInput(draft.receipt.id), NOW)),
    );
    expect(answer.status).toBe(400);
    expect(answer.body.error).toMatchObject({
      code: 'ALUMNI_POLICY_SELF_APPROVAL',
      details: PROMPT,
    });
    expect(f.quiet).toHaveLength(0);
  });

  it('AC1 an unnamed person is refused with the same prompt and no other person', async () => {
    const f = fixture(),
      service = new AlumniQuietHoursService(f.deps);
    const draft = await service.propose(ACTOR, { ...EVIDENCE, ...VALUES });
    f.ports.isNamedApprover.mockResolvedValue(false);
    const answer = filterException(
      await caught(
        service.publish(APPROVER, publishInput(draft.receipt.id), NOW),
      ),
    );
    expect(answer.body.error).toMatchObject({
      code: 'ALUMNI_POLICY_NAMED_APPROVER_REQUIRED',
      details: PROMPT,
    });
    expect(answer.raw).not.toContain(ACTOR.userId);
    expect(f.ports.isNamedApprover).toHaveBeenCalledWith(
      ACTOR.organizationId,
      'alumni.quiet_hours',
      APPROVER.userId,
    );
  });

  it('AC1 approver or staff standing never creates a subject feedback grant', async () => {
    const f = fixture(),
      service = new AlumniFeedbackGrantsService(f.deps);
    await refused(service.choose(APPROVER, CHOICE, NOW), 'RESOURCE.NOT_FOUND');
    expect(f.grants).toHaveLength(0);
    expect(f.receipts).toHaveLength(0);
  });
});

describe('AC2 tenant and school isolation', () => {
  it('AC2 quiet hours: another school or tenant neither publishes nor reads', async () => {
    const f = fixture(),
      service = new AlumniQuietHoursService(f.deps);
    const draft = await service.propose(ACTOR, { ...EVIDENCE, ...VALUES });
    for (const other of [SCHOOL_B, TENANT_B])
      await refused(
        service.publish(
          { ...other, userId: APPROVER.userId },
          publishInput(draft.receipt.id),
          NOW,
        ),
        'RESOURCE.NOT_FOUND',
      );
    const published = await service.publish(
      APPROVER,
      publishInput(draft.receipt.id),
      NOW,
    );
    for (const other of [SCHOOL_B, TENANT_B]) {
      await refused(
        service.current(other, NOW),
        'ALUMNI_QUIET_HOURS_NOT_PUBLISHED',
      );
      await refused(
        service.bound(other, published.receipt.id),
        'RESOURCE.NOT_FOUND',
      );
    }
  });

  it('AC2 feedback grant: a sibling-school binding cannot reach another school registration', async () => {
    const f = fixture(),
      service = new AlumniFeedbackGrantsService(f.deps);
    for (const other of [SCHOOL_B, TENANT_B]) {
      f.bindings.push({
        tenant_id: other.tenantId,
        organization_id: other.organizationId,
        principal_id: other.userId,
        student_id: 'student-1',
      });
      await refused(service.choose(other, CHOICE, NOW), 'RESOURCE.NOT_FOUND');
    }
    expect(f.grants).toHaveLength(0);
    await service.choose(ACTOR, CHOICE, NOW);
    for (const other of [SCHOOL_B, TENANT_B])
      await refused(
        service.currentGrant(other, CHOICE, NOW),
        'RESOURCE.NOT_FOUND',
      );
  });
});

describe('AC3 append-only versions', () => {
  const DAY2 = '2026-12-23T10:00:00.000Z';

  it('AC3 a correction supersedes a not-yet-effective version and earlier work keeps its version', async () => {
    const f = fixture(),
      service = new AlumniQuietHoursService(f.deps);
    const first = await service.propose(ACTOR, { ...EVIDENCE, ...VALUES });
    const v1 = await service.publish(
      APPROVER,
      publishInput(first.receipt.id),
      NOW,
    );
    const propose = (intentId: string, endMinute: number) =>
      service.propose(ACTOR, {
        ...EVIDENCE,
        ...VALUES,
        intentId,
        endMinute,
        effectiveFrom: DAY2,
      });
    const wrong = await propose('idem-0003', 400);
    const v2 = await service.publish(
      APPROVER,
      publishInput(wrong.receipt.id, {
        intentId: 'idem-0004',
        expectedVersion: 1,
      }),
      NOW,
    );
    const right = await propose('idem-0005', 420);
    const v3 = await service.publish(
      APPROVER,
      publishInput(right.receipt.id, {
        intentId: 'idem-0006',
        expectedVersion: 2,
      }),
      NOW,
    );
    expect(v3.receipt.supersedes_id).toBe(v2.receipt.id);
    expect(await service.current(ACTOR, new Date(DAY2))).toMatchObject({
      version: 3,
      endMinute: 420,
    });
    expect(await service.bound(ACTOR, v1.receipt.id)).toMatchObject({
      version: 1,
      endMinute: 360,
    });
    expect(await service.bound(ACTOR, v2.receipt.id)).toMatchObject({
      version: 2,
      endMinute: 400,
    });
  });

  it('AC3 withdrawal supersedes the grant receipt and leaves the grant row', async () => {
    const f = fixture(),
      service = new AlumniFeedbackGrantsService(f.deps);
    const granted = await service.choose(ACTOR, CHOICE, NOW);
    const row = { ...f.grants[0] };
    const withdrawn = await service.choose(
      ACTOR,
      {
        ...CHOICE,
        intentId: 'idem-0002',
        granted: false,
        expectedVersion: 1,
      },
      NOW,
    );
    expect(withdrawn.receipt.supersedes_id).toBe(granted.receipt.id);
    expect(f.receipts).toHaveLength(2);
    expect(f.grants).toEqual([row]);
  });
});

describe('AC4 consumer reads', () => {
  it('AC4 the grant read returns only the in-force grant', async () => {
    const f = fixture(),
      service = new AlumniFeedbackGrantsService(f.deps);
    const missing = () =>
      refused(
        service.currentGrant(ACTOR, CHOICE, NOW),
        'ALUMNI_FEEDBACK_GRANT_MISSING',
      );
    await missing();
    const granted = await service.choose(ACTOR, CHOICE, NOW);
    expect(await service.currentGrant(ACTOR, CHOICE, NOW)).toEqual({
      grantId: granted.receipt.target_id,
      receiptId: granted.receipt.id,
      version: 1,
      audience: CHOICE.audience,
    });
    await service.choose(
      ACTOR,
      {
        ...CHOICE,
        intentId: 'idem-0002',
        granted: false,
        expectedVersion: 1,
      },
      NOW,
    );
    await missing();
  });

  it('AC4 the quiet-hours read returns only the version in force at dispatch', async () => {
    const f = fixture(),
      service = new AlumniQuietHoursService(f.deps);
    const draft = await service.propose(ACTOR, {
      ...EVIDENCE,
      ...VALUES,
      effectiveFrom: '2026-12-23T10:00:00.000Z',
    });
    await service.publish(APPROVER, publishInput(draft.receipt.id), NOW);
    await refused(
      service.current(ACTOR, NOW),
      'ALUMNI_QUIET_HOURS_NOT_PUBLISHED',
    );
  });
});

describe('AC5 release refusal', () => {
  it('AC5 the default ports refuse every lifecycle method and write nothing', async () => {
    const f = fixture();
    const deps = { ...f.deps, ports: REFUSED_ALUMNI_POLICY_PORTS };
    const quiet = new AlumniQuietHoursService(deps),
      feedback = new AlumniFeedbackGrantsService(deps),
      work = jest.fn(() => Promise.resolve(true));
    const calls: Array<() => Promise<unknown>> = [
      () => quiet.propose(ACTOR, { ...EVIDENCE, ...VALUES }),
      () => quiet.publish(APPROVER, publishInput('row-1'), NOW),
      () => quiet.current(ACTOR, NOW),
      () => quiet.bound(ACTOR, 'row-1'),
      () => feedback.choose(ACTOR, CHOICE, NOW),
      () => feedback.currentGrant(ACTOR, CHOICE, NOW),
      () => feedback.withCurrentGrant(ACTOR, CHOICE, work, NOW),
    ];
    for (const call of calls)
      await refused(call(), 'RELEASE.OPERATION.DISABLED');
    expect([f.receipts, f.quiet, f.grants]).toEqual([[], [], []]);
    expect(work).not.toHaveBeenCalled();
  });
});
