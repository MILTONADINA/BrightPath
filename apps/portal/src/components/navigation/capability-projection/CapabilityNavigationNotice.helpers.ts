import {
  FAIL_CLOSED_DESCRIPTION,
  VIEW_STATE_PRESENTATION,
  type UxOutcome,
} from '@/components/states/view-state';

/** When the admitted set is empty but readable, say so truthfully. */
export const NOTHING_ADMITTED_TITLE = 'No workflows are available to you here';

export const NOTHING_ADMITTED_DESCRIPTION =
  'Nothing in this release is turned on for your account at this school.';

export function noticeText(notice: UxOutcome | null): { title: string; description: string } {
  if (!notice) return { title: NOTHING_ADMITTED_TITLE, description: NOTHING_ADMITTED_DESCRIPTION };
  const presentation = VIEW_STATE_PRESENTATION[notice.state];
  const description =
    notice.safeAction === 'none_fail_closed' ? FAIL_CLOSED_DESCRIPTION : presentation.description;
  return { title: presentation.title, description };
}
