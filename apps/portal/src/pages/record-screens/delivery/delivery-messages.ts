import { codeIs, custodyErrorCode } from '@/components/boarding/custody/custody-request';

const MESSAGES: ReadonlyArray<readonly [string, string]> = [
  ['REPORT_CARD.DELIVERY.SELF_APPROVAL', 'You prepared this draft. Another person named by the school must publish it.'],
  ['REPORT_CARD.DELIVERY.APPROVER_REQUIRED', 'Invite and name an approver for this school.'],
  ['RELEASE.OPERATION.DISABLED', "This is not available in your school's release."],
  ['RELEASE_OPERATION_DISABLED', "This is not available in your school's release."],
];

export function deliveryMessage(error: unknown, fallback: string): string {
  const code = custodyErrorCode(error);
  return MESSAGES.find(([token]) => codeIs(code, token))?.[1] ?? fallback;
}
