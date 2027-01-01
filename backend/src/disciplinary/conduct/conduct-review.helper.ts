import {
  authorityDenied,
  versionConflict,
} from './conduct-authority-ceremony.helper';

interface Current {
  id: string;
  version: number;
  principal_id: string;
  author_id: string;
  actor_id?: string;
  act: string;
}

/** A replacement is another immutable draft by the same author. */
export function reviewTransition(
  current: Current | null,
  input: { act: string; expected_version: number; draft_id?: string },
  person: string,
) {
  if (
    (current?.version ?? 0) !== input.expected_version ||
    current?.id !== input.draft_id
  )
    versionConflict();
  if (!current) {
    if (input.act !== 'draft') versionConflict();
    return 1;
  }
  if (current.principal_id === person) authorityDenied();
  if (input.act === 'end') {
    if (current.act !== 'approve') versionConflict();
    if (person !== current.author_id && person !== current.actor_id)
      authorityDenied();
  } else {
    if (current.act !== 'draft') versionConflict();
    if ((input.act === 'draft') !== (person === current.author_id))
      authorityDenied();
  }
  return current.version + 1;
}
