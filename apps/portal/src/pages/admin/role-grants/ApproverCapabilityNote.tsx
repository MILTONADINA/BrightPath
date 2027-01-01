/**
 * Defaults 22 (feature 33): an appointee sees the menu entry only with the
 * matching stored capability, so the naming dialog says when it is missing.
 */
import { useQuery } from '@tanstack/react-query';
import { Alert } from '@mui/material';
import { fetchNamedPermissions } from './named-permissions/named-permissions-api';

/** Family to the capabilities any one of which gives the screen its entry. */
const FAMILY_SCREEN_CAPABILITIES: Readonly<Record<string, readonly string[]>> = {
  'security.work_order_types': ['facility.workorder.manage'],
  'security.facility_safety': ['facility.workorder.manage', 'facility.workorder.complete'],
  'security.entry_procedures': ['security.visitor.record'],
  'security.round_assignments': ['security.round.record'],
  'security.retention_policy': [
    'security.visitor.record',
    'security.round.record',
    'security.incident.review',
  ],
};

/** Every page: "not held" is never said from a part of the list. */
async function holdsAny(school: string, person: string, capabilities: readonly string[]) {
  let cursor: string | null = null;
  for (let page = 0; page < 50; page += 1) {
    const data = await fetchNamedPermissions(school, cursor);
    const held = data.items.some(
      (g) => g.person_id === person && g.state === 'ACTIVE' && capabilities.includes(g.capability)
    );
    if (held) return true;
    cursor = data.next_cursor;
    if (!cursor) return false;
  }
  throw new Error('The permission list did not end');
}

export function ApproverCapabilityNote({
  school,
  family,
  person,
}: {
  school: string;
  family: string;
  person: string;
}) {
  const needed = FAMILY_SCREEN_CAPABILITIES[family];
  const held = useQuery({
    queryKey: ['approver-capability', school, person, family],
    queryFn: () => holdsAny(school, person, needed ?? []),
    enabled: !!needed && !!person,
    retry: false,
  });
  if (!needed || !person) return null;
  if (held.isError) {
    return (
      <Alert severity="info">
        Could not check this person's permissions. Without {needed.join(' or ')} they see no menu
        entry.
      </Alert>
    );
  }
  if (held.data !== false) return null;
  return (
    <Alert severity="warning" role="alert">
      This person does not hold {needed.join(' or ')}. They can be named, but they see no menu entry
      until you give that permission.
    </Alert>
  );
}
