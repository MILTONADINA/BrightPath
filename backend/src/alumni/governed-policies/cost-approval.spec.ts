import { ValidationPipe } from '@nestjs/common';
import { costApprovalInForce } from './cost-approval-read.helper';
import { AlumniCostApprovalService } from './cost-approval.service';
import { receiptValues } from './governed-policy-stored';
import { AlumniCostApprovalController } from './cost-approval.controller';
import { CostApprovalRequestDto } from './cost-approval.dto';
import { REFUSED_ALUMNI_POLICY_PORTS } from './governed-policy.ports';
import { auditOver } from '../alumni-doubles.spec-helper';
import {
  ACTOR,
  APPROVER,
  EVIDENCE,
  NOW,
  fixture,
} from './governed-policy.spec-helper';

const refused = (promise: Promise<unknown>, code: string) =>
  expect(promise).rejects.toMatchObject({ response: { code } });
const scope = {
  tenant_id: ACTOR.tenantId,
  organization_id: ACTOR.organizationId,
};
const OTHER_SCHOOL = '77777777-7777-4777-8777-777777777777';
const OTHER_TENANT = '99999999-9999-4999-8999-999999999999';
const day = (n: number) => new Date(NOW.getTime() + n * 86_400_000);
const values = {
  purpose: 'EVENT_REMINDER' as const,
  channel: 'SMS' as const,
  budgetReference: 'budget line 12',
  amountMinor: '250000',
  currency: 'KES',
  expiresAt: null as string | null,
};
type Fixture = ReturnType<typeof fixture>;

const inForce = (f: Fixture, at = NOW, where = scope) =>
  costApprovalInForce(f.deps.prisma, where, 'EVENT_REMINDER', 'SMS', at);

async function approve(
  f: Fixture,
  version: number,
  over: Partial<typeof values> = {},
  school = ACTOR.organizationId,
  tenantId = ACTOR.tenantId,
  at = NOW,
) {
  const service = new AlumniCostApprovalService(f.deps);
  const key = `${tenantId}-${school}-${version}`;
  const request = await service.request(
    { ...ACTOR, tenantId, organizationId: school },
    { ...EVIDENCE, intentId: `request-${key}`, ...values, ...over },
  );
  return service.approve(
    { ...APPROVER, tenantId, organizationId: school },
    {
      ...EVIDENCE,
      intentId: `approve-${key}`,
      requestId: request.receipt.id,
      expectedVersion: version,
    },
    at,
  );
}

const revocation = {
  ...EVIDENCE,
  intentId: 'revoke-1',
  purpose: 'EVENT_REMINDER' as const,
  channel: 'SMS' as const,
  expectedVersion: 1,
};

it('AC2 J174 approves by a different named person with exact minor units, and applies a replay once', async () => {
  const f = fixture(),
    service = new AlumniCostApprovalService(f.deps);
  const request = await service.request(ACTOR, { ...EVIDENCE, ...values });
  const input = {
    ...EVIDENCE,
    intentId: 'approve-1',
    requestId: request.receipt.id,
    expectedVersion: 0,
  };
  await refused(
    service.approve(ACTOR, input, NOW),
    'ALUMNI_POLICY_SELF_APPROVAL',
  );
  await expect(service.approve(ACTOR, input, NOW)).rejects.toMatchObject({
    response: {
      details: {
        prompt: 'INVITE_AND_NAME_APPROVER',
        family: 'alumni.cost_owner',
      },
    },
  });
  f.ports.isNamedApprover.mockResolvedValueOnce(false);
  await refused(
    service.approve(APPROVER, input, NOW),
    'ALUMNI_POLICY_NAMED_APPROVER_REQUIRED',
  );
  expect(f.approvals).toHaveLength(0);
  const done = await service.approve(APPROVER, input, NOW);
  await expect(service.approve(APPROVER, input, day(1))).resolves.toMatchObject(
    { replayed: true },
  );
  expect(f.approvals).toHaveLength(1);
  expect(f.approvals[0]).toMatchObject({
    ...scope,
    purpose: 'EVENT_REMINDER',
    channel: 'SMS',
    owner_user_id: APPROVER.userId,
    budget_reference: 'budget line 12',
    approved_at: NOW,
    expires_at: null,
  });
  expect(done.receipt).toMatchObject({
    subject_id: ACTOR.userId,
    amount_minor: BigInt(250000),
    currency: 'KES',
    effective_from: NOW,
  });
  // Feature 14 FR-008: the money is typed; the values still name it.
  expect(done.receipt).not.toHaveProperty('payload');
  expect(receiptValues(done.receipt)).toMatchObject({
    amountMinor: '250000',
    currency: 'KES',
  });
});

it('AC2 J174 refuses unnamed preparers, free channels, inexact money and past expiry', async () => {
  const f = fixture(),
    service = new AlumniCostApprovalService(f.deps);
  const request = (over: object) =>
    service.request(ACTOR, { ...EVIDENCE, ...values, ...over });
  for (const bad of [
    { channel: 'EMAIL' },
    { purpose: 'MARKETING' },
    { amountMinor: 250000 },
    { amountMinor: '10.5' },
    { amountMinor: '0' },
    { amountMinor: '1e3' },
    { amountMinor: '1'.repeat(19) },
    { currency: 'kes' },
    { budgetReference: ' ' },
  ])
    await refused(request(bad), 'ALUMNI_POLICY_VALUES_INVALID');
  await refused(request({ expiresAt: 'soon' }), 'ALUMNI_POLICY_WINDOW_INVALID');
  f.ports.canPreparePolicy.mockResolvedValueOnce(false);
  await refused(request({}), 'ALUMNI_POLICY_PREPARER_REQUIRED');
  expect(f.receipts).toHaveLength(0);
  await refused(
    approve(f, 0, { expiresAt: NOW.toISOString() }),
    'ALUMNI_POLICY_WINDOW_STALE',
  );
  expect(f.approvals).toHaveLength(0);
});

it('AC3 J174 counts only the latest approval in force: not a request, a superseded or a revoked one', async () => {
  const f = fixture(),
    service = new AlumniCostApprovalService(f.deps);
  await service.request(ACTOR, { ...EVIDENCE, ...values });
  await expect(inForce(f)).resolves.toBe(false);
  await approve(f, 0);
  await expect(inForce(f, day(-1))).resolves.toBe(false);
  await expect(inForce(f)).resolves.toBe(true);
  // The successor expires; the open-ended approval it replaced stays replaced.
  await approve(f, 1, { expiresAt: day(2).toISOString() });
  await expect(inForce(f, day(1))).resolves.toBe(true);
  await expect(inForce(f, day(2))).resolves.toBe(false);
  expect(f.approvals[0]).toMatchObject({ revoked_at: null, expires_at: null });
  await approve(f, 2);
  await service.revoke(APPROVER, { ...revocation, expectedVersion: 3 }, day(3));
  await expect(inForce(f, day(4))).resolves.toBe(false);
  // Work timed before the revocation reads the version in force then.
  await expect(inForce(f, day(2))).resolves.toBe(true);
  expect(f.approvals).toHaveLength(3);
});

it('AC2 J174 revocation needs a named approver and a standing approval', async () => {
  const f = fixture(),
    service = new AlumniCostApprovalService(f.deps);
  await refused(
    service.revoke(APPROVER, { ...revocation, expectedVersion: 0 }),
    'ALUMNI_COST_APPROVAL_NOT_CURRENT',
  );
  await approve(f, 0);
  f.ports.isNamedApprover.mockResolvedValueOnce(false);
  await refused(
    service.revoke(APPROVER, revocation),
    'ALUMNI_POLICY_NAMED_APPROVER_REQUIRED',
  );
  await refused(
    service.revoke(APPROVER, { ...revocation, expectedVersion: 0 }),
    'ALUMNI_POLICY_VERSION_CONFLICT',
  );
  await service.revoke(APPROVER, revocation, NOW);
  await expect(service.revoke(APPROVER, revocation)).resolves.toMatchObject({
    replayed: true,
  });
  await refused(
    service.revoke(APPROVER, {
      ...revocation,
      intentId: 'revoke-2',
      expectedVersion: 2,
    }),
    'ALUMNI_COST_APPROVAL_NOT_CURRENT',
  );
});

it('AC4 J174 keeps every query to its own tenant and school', async () => {
  const f = fixture(),
    service = new AlumniCostApprovalService(f.deps);
  await approve(f, 0);
  for (const other of [
    { ...scope, organization_id: OTHER_SCHOOL },
    { ...scope, tenant_id: OTHER_TENANT },
  ])
    await expect(inForce(f, NOW, other)).resolves.toBe(false);
  const request = f.receipts.find((r) => r.operation === 'COST_REQUEST');
  for (const other of [
    { ...APPROVER, organizationId: OTHER_SCHOOL },
    { ...APPROVER, tenantId: OTHER_TENANT },
  ]) {
    await refused(
      service.approve(other, {
        ...EVIDENCE,
        intentId: `steal-${other.tenantId}-${other.organizationId}`,
        requestId: String(request?.id),
        expectedVersion: 0,
      }),
      'RESOURCE.NOT_FOUND',
    );
    await refused(
      service.revoke(other, { ...revocation, expectedVersion: 0 }),
      'ALUMNI_COST_APPROVAL_NOT_CURRENT',
    );
    expect((await service.list(other, {})).data).toEqual([]);
  }
  expect((await service.list(APPROVER, {})).data).toHaveLength(2);
});

it("AC4 J174 another school's or tenant's later decision never decides this school's", async () => {
  const f = fixture(),
    service = new AlumniCostApprovalService(f.deps);
  await approve(f, 0);
  for (const [school, tenantId] of [
    [OTHER_SCHOOL, ACTOR.tenantId],
    [ACTOR.organizationId, OTHER_TENANT],
  ]) {
    await approve(f, 0, {}, school, tenantId);
    await service.revoke(
      { ...APPROVER, tenantId, organizationId: school },
      { ...revocation, intentId: `revoke-${tenantId}-${school}` },
      NOW,
    );
  }
  await expect(inForce(f)).resolves.toBe(true);
});

it('AC4 J174 never honours an approval row of another tenant, school, purpose or channel', async () => {
  const f = fixture();
  await approve(f, 0);
  const row = { ...f.approvals[0] };
  for (const forged of [
    { tenant_id: OTHER_TENANT },
    { organization_id: OTHER_SCHOOL },
    { purpose: 'FUNDRAISING' },
    { channel: 'WHATSAPP' },
    { revoked_at: NOW },
  ]) {
    Object.assign(f.approvals[0], row, forged);
    await expect(inForce(f)).resolves.toBe(false);
  }
  // A row no decision created does not count.
  Object.assign(f.approvals[0], row);
  f.receipts.length = 0;
  await expect(inForce(f)).resolves.toBe(false);
});

it('AC5 J174 refuses every step in a release runtime until admitted and bound', async () => {
  const f = fixture();
  const service = new AlumniCostApprovalService({
    ...f.deps,
    ports: REFUSED_ALUMNI_POLICY_PORTS,
  });
  const off = 'RELEASE.OPERATION.DISABLED';
  await refused(service.request(ACTOR, { ...EVIDENCE, ...values }), off);
  await refused(
    service.approve(APPROVER, {
      ...EVIDENCE,
      requestId: 'x',
      expectedVersion: 0,
    }),
    off,
  );
  await refused(service.revoke(APPROVER, revocation), off);
  await refused(service.list(ACTOR, {}), off);
  const controller = new AlumniCostApprovalController(
    f.prisma,
    auditOver(f.audit.logAwait),
    REFUSED_ALUMNI_POLICY_PORTS,
  );
  await refused(
    controller.list(
      { user: { tenant_id: ACTOR.tenantId, sub: ACTOR.userId } },
      {},
    ),
    'ALUMNI_POLICY_SCHOOL_NOT_GRANTED',
  );
  expect(f.receipts).toHaveLength(0);
});

it('AC5 J174 routes act for the server-resolved school and validate their DTOs', async () => {
  const f = fixture();
  const controller = new AlumniCostApprovalController(
    f.prisma,
    auditOver(f.audit.logAwait),
    f.ports,
  );
  const as = (userId: string) => ({
    user: { tenant_id: ACTOR.tenantId, sub: userId },
  });
  const request = await controller.request(as(ACTOR.userId), {
    ...EVIDENCE,
    ...values,
  });
  await controller.approve(as(APPROVER.userId), request.receipt.id, {
    ...EVIDENCE,
    intentId: 'approve-route',
    expectedVersion: 0,
  });
  await controller.revoke(as(APPROVER.userId), revocation);
  const page = await controller.list(as(ACTOR.userId), { limit: 2 });
  expect(page.data).toHaveLength(2);
  expect(page.nextCursor).not.toBeNull();

  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const body = { type: 'body' as const, metatype: CostApprovalRequestDto };
  const good = { ...EVIDENCE, ...values };
  await expect(pipe.transform(good, body)).resolves.toBeInstanceOf(
    CostApprovalRequestDto,
  );
  for (const bad of [
    { ...good, channel: 'EMAIL' },
    { ...good, amountMinor: 100 },
    { ...good, amountMinor: '1.5' },
    { ...good, currency: 'KSH1' },
    { ...good, approverId: ACTOR.userId },
  ])
    await expect(pipe.transform(bad, body)).rejects.toThrow();
});

it('CO-4 refuses a currency the ledger exponent table does not list', async () => {
  const f = fixture(),
    service = new AlumniCostApprovalService(f.deps);
  await refused(
    service.request(ACTOR, { ...EVIDENCE, ...values, currency: 'XXX' }),
    'ALUMNI_POLICY_VALUES_INVALID',
  );
  expect(f.receipts).toHaveLength(0);
});
