import { AlumniCostApprovalService } from './cost-approval.service';
import { AlumniDirectoryDisclosureService } from './directory-disclosure.service';
import { policyActorFrom } from './governed-policy-http.helper';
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
const disclosure = {
  minCohort: 10,
  mode: 'DENY' as const,
  effectiveFrom: NOW.toISOString(),
  effectiveUntil: null,
};
const publish = (proposalId: string, version: number) => ({
  ...EVIDENCE,
  intentId: `publish-${version}`,
  proposalId,
  expectedVersion: version,
});

async function draft(f: ReturnType<typeof fixture>, n: number) {
  const service = new AlumniDirectoryDisclosureService(f.deps);
  const result = await service.propose(ACTOR, {
    ...EVIDENCE,
    intentId: `draft-${n}`,
    ...disclosure,
  });
  return { service, receipt: result.receipt };
}

it('refuses to publish or approve a stored draft whose values cannot be read', async () => {
  const f = fixture();
  const { service, receipt } = await draft(f, 1);
  receipt.payload = { minCohort: '10' };
  await refused(
    service.publish(APPROVER, publish(receipt.id, 0), NOW),
    'ALUMNI_POLICY_VALUES_INVALID',
  );
  const costs = new AlumniCostApprovalService(f.deps);
  const request = await costs.request(ACTOR, {
    ...EVIDENCE,
    intentId: 'cost-1',
    purpose: 'FUNDRAISING',
    channel: 'WHATSAPP',
    budgetReference: 'line 1',
    amountMinor: '5',
    currency: 'KES',
    expiresAt: null,
  });
  request.receipt.payload = { amountMinor: 5 };
  await refused(
    costs.approve(APPROVER, {
      ...EVIDENCE,
      intentId: 'cost-approve-1',
      requestId: request.receipt.id,
      expectedVersion: 0,
    }),
    'ALUMNI_POLICY_VALUES_INVALID',
  );
  expect(f.disclosure).toHaveLength(0);
  expect(f.approvals).toHaveLength(0);
});

it('refuses a successor when the previous publication has no readable start', async () => {
  const f = fixture();
  const first = await draft(f, 1);
  const published = await first.service.publish(
    APPROVER,
    publish(first.receipt.id, 0),
    NOW,
  );
  published.receipt.payload = {};
  const second = await draft(f, 2);
  await refused(
    second.service.publish(APPROVER, publish(second.receipt.id, 1), NOW),
    'ALUMNI_POLICY_VALUES_INVALID',
  );
});

it('leaves a bounded row no publication created exactly as it is', async () => {
  const f = fixture();
  const legacy = {
    ...scope,
    id: 'legacy',
    min_cohort: 10,
    mode: 'DENY',
    version: 1,
    effective_from: new Date(NOW.getTime() - 1000),
    effective_to: new Date(NOW.getTime() + 1000),
  };
  f.disclosure.push({ ...legacy });
  const { service, receipt } = await draft(f, 1);
  await service.publish(APPROVER, publish(receipt.id, 0), NOW);
  expect(f.disclosure[0]).toEqual(legacy);
  expect(f.disclosure).toHaveLength(2);
});

it('lists only for a preparer or a named approver', async () => {
  const f = fixture(),
    service = new AlumniDirectoryDisclosureService(f.deps);
  f.ports.canPreparePolicy.mockResolvedValue(false);
  f.ports.isNamedApprover.mockResolvedValueOnce(false);
  await refused(service.list(ACTOR, {}), 'ALUMNI_POLICY_PREPARER_REQUIRED');
  await expect(service.list(ACTOR, {})).resolves.toMatchObject({ data: [] });
});

it('answers unauthorized when the request names no person', async () => {
  const f = fixture();
  await expect(
    policyActorFrom(
      { user: { tenant_id: ACTOR.tenantId } },
      f.ports,
      'alumni.cost_owner',
    ),
  ).rejects.toMatchObject({ status: 401 });
  expect(f.ports.actingOrganizationId).not.toHaveBeenCalled();
});
