/**
 * A workspace tab that lists records from one workspace section, with a denied
 * state (section not visible to the caller) and an empty state. Only the fields
 * named in `describe` are rendered; free text from the record is never shown.
 */
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Typography from '@mui/material/Typography';
import { DeniedState, EmptyState, StatusChip } from '../PageStates';
import { shortRef, type Section, type WorkspaceRecord } from './workspaceModel';

export interface RecordDescription {
  title: string;
  detail?: string | null;
  status?: string | null;
  action?: ReactNode;
}

export function RecordListTab({
  section,
  label,
  emptyTitle,
  emptyBody,
  describe,
  notice,
}: {
  section: Section;
  label: string;
  emptyTitle: string;
  emptyBody?: string;
  describe: (record: WorkspaceRecord) => RecordDescription;
  notice?: ReactNode;
}) {
  if (!section.visible) return <DeniedState title={`${label} are not available to you`} />;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {notice}
      {section.items.length === 0 ? (
        <EmptyState title={emptyTitle}>{emptyBody}</EmptyState>
      ) : (
        <List aria-label={label} disablePadding>
          {section.items.map((record) => {
            const d = describe(record);
            return (
              <ListItem key={record.id} divider sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
                <Box sx={{ flex: 1, minWidth: 200 }}>
                  <Typography sx={{ fontWeight: 600 }}>
                    {d.title} <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}>{shortRef(record.id)}</Box>
                  </Typography>
                  {d.detail && <Typography sx={{ color: 'text.secondary' }}>{d.detail}</Typography>}
                </Box>
                {d.status && <StatusChip status={d.status} />}
                {d.action}
              </ListItem>
            );
          })}
        </List>
      )}
    </Box>
  );
}

/** Reads a string field or null. */
export function field(record: Record<string, unknown>, key: string): string | null {
  const v = record[key];
  return typeof v === 'string' && v.length > 0 ? v : null;
}

export function humanize(value: string | null): string {
  return value ? value.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) : '';
}
