import { custodyErrorCode, codeIs } from '@/components/boarding/custody/custody-request';
import type { CostReceipt } from '@/lib/api/alumni-cost-approvals';

const stream = (receipt: CostReceipt) => `${receipt.values.purpose}:${receipt.values.channel}`;

/** Latest decision (approve or revoke) of each purpose and channel. */
export function latestDecisions(receipts: readonly CostReceipt[]): ReadonlyMap<string, CostReceipt> {
  const latest = new Map<string, CostReceipt>();
  for (const receipt of receipts) {
    if (receipt.operation === 'COST_REQUEST') continue;
    const held = latest.get(stream(receipt));
    if (!held || receipt.version > held.version) latest.set(stream(receipt), receipt);
  }
  return latest;
}

/** The version a decision on this purpose and channel must have seen. */
export function seenVersion(receipts: readonly CostReceipt[], of: CostReceipt): number {
  return latestDecisions(receipts).get(stream(of))?.version ?? 0;
}

export function isApproved(receipts: readonly CostReceipt[], request: CostReceipt): boolean {
  return receipts.some((r) => r.operation === 'COST_APPROVE' && r.values.requestId === request.id);
}

export function isInForce(receipts: readonly CostReceipt[], receipt: CostReceipt): boolean {
  if (receipt.operation !== 'COST_APPROVE') return false;
  if (latestDecisions(receipts).get(stream(receipt))?.id !== receipt.id) return false;
  const expiry = receipt.values.expiresAt;
  return !expiry || Date.parse(expiry) > Date.now();
}

const MESSAGES: ReadonlyArray<readonly [string, string]> = [
  ['ALUMNI_POLICY_SELF_APPROVAL', 'You requested this. Another person named by the school must approve it.'],
  ['ALUMNI_POLICY_NAMED_APPROVER_REQUIRED', 'Only a person the school named as cost owner approver can do this.'],
  ['ALUMNI_POLICY_PREPARER_REQUIRED', 'You do not hold the grant this needs.'],
  ['ALUMNI_POLICY_VERSION_CONFLICT', 'The decision history changed. It was read again; check it before you try again.'],
  ['ALUMNI_POLICY_SCHOOL_NOT_GRANTED', 'This operation is not granted to you.'],
  ['RELEASE.OPERATION.DISABLED', "This is not available in your school's release."],
  ['RELEASE_OPERATION_DISABLED', "This is not available in your school's release."],
];

export function costMessage(error: unknown, fallback: string): string {
  const code = custodyErrorCode(error);
  return MESSAGES.find(([token]) => codeIs(code, token))?.[1] ?? fallback;
}
