import type { CommModerationRemedyTargetDto } from './comm-moderation-remedy-targets.dto';

/**
 * features/feature-09 FR-024.c. Pure projection of the case's own records into
 * restore targets. A label is a position, never a person or file name.
 */
export function toRemedyTargets(
  senderId: string,
  members: readonly { user_id: string; left_at: Date | null }[],
  fileIds: readonly string[],
  guardians: readonly { id: string; user_id: string | null }[],
  links: readonly { id: string; person_ref: string; purpose: string }[],
): CommModerationRemedyTargetDto[] {
  const targets: CommModerationRemedyTargetDto[] = [];
  const names = new Map<string, string>();
  let recipients = 0;
  for (const member of members) {
    const author = member.user_id === senderId;
    const name = author
      ? 'Author of the reported message'
      : `Recipient ${(recipients += 1)}`;
    names.set(member.user_id, name);
    targets.push({
      kind: author ? 'participant_access' : 'message_visibility',
      target_ref: member.user_id,
      label: member.left_at ? `${name} (left the conversation)` : name,
      purpose: null,
    });
  }
  fileIds.forEach((id, index) =>
    targets.push({
      kind: 'file_access',
      target_ref: id,
      label: `Attachment ${index + 1}`,
      purpose: null,
    }),
  );
  links.forEach((link, index) => {
    const userId = guardians.find((g) => g.id === link.person_ref)?.user_id;
    const person = (userId && names.get(userId)) || 'a participant';
    targets.push({
      kind: 'recipient_relationship',
      target_ref: link.id,
      label: `Relationship ${index + 1}, held by ${person}`,
      purpose: link.purpose as CommModerationRemedyTargetDto['purpose'],
    });
  });
  return targets;
}
