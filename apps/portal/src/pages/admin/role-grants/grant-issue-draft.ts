import { hasTypedInput } from '@/components/unsaved-input/typed-input';
import type { DelegableRole } from './grants-api';

/** Authored values live in the workspace, not in a dialog that closes on submission. */
export interface GrantIssueDraft {
  principal: string;
  role: DelegableRole;
  start: string;
  end: string;
}
export const EMPTY_GRANT_ISSUE: GrantIssueDraft = {
  principal: '',
  role: 'teacher',
  start: '',
  end: '',
};
export function hasGrantIssueInput(draft: GrantIssueDraft): boolean {
  return (
    draft.role !== 'teacher' ||
    hasTypedInput({ principal: draft.principal, start: draft.start, end: draft.end })
  );
}
