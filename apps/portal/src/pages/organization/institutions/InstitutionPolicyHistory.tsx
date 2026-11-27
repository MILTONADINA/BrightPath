import { List, ListItem, ListItemText, Typography } from '@mui/material';
import type { PolicyVersion } from './institutionsApi';

const fmt = (iso: string) => new Date(iso).toLocaleDateString();

/** Version history, newest first. Versions are never edited in place. */
export function InstitutionPolicyHistory({ versions }: { versions: PolicyVersion[] }) {
  if (versions.length === 0) {
    return <Typography color="text.secondary">No policy has been published yet.</Typography>;
  }
  return (
    <List aria-label="Policy version history" dense>
      {versions.map((v, index) => (
        <ListItem key={v.id} divider>
          <ListItemText
            primary={`Version ${v.version_no}${index === 0 ? ' (latest)' : ''}`}
            secondary={`From ${fmt(v.effective_from)}${v.effective_to ? ` to ${fmt(v.effective_to)}` : ''} · age of majority ${
              v.age_policy.age_of_majority_years ?? '—'
            } · attendance ${v.attendance_policy.attendance_mode ?? '—'}`}
          />
        </ListItem>
      ))}
    </List>
  );
}
