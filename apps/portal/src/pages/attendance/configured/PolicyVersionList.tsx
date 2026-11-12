/**
 * Attendance policy versions, newest first. Only a draft can be published;
 * published and superseded versions are read-only history (FR-011: no rollback,
 * no in-place change of the version in use).
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import type { AttendancePolicyVersion } from '@/lib/api/attendance-configured';

interface PolicyVersionListProps {
  versions: AttendancePolicyVersion[];
  busy: boolean;
  onPublish: (versionId: string) => void;
}

const STATUS_COLOR = { draft: 'default', published: 'success', superseded: 'default' } as const;

export function PolicyVersionList({ versions, busy, onPublish }: PolicyVersionListProps) {
  if (versions.length === 0) return null;
  return (
    <Table size="small" aria-label="Attendance policy versions">
      <TableHead>
        <TableRow>
          <TableCell>Version</TableCell>
          <TableCell>Status</TableCell>
          <TableCell>Sessions</TableCell>
          <TableCell>Statuses</TableCell>
          <TableCell>Correction window</TableCell>
          <TableCell />
        </TableRow>
      </TableHead>
      <TableBody>
        {versions.map((v) => (
          <TableRow key={v.id} data-testid={`policy-version-${v.version_no}`}>
            <TableCell>{v.version_no}</TableCell>
            <TableCell>
              <Chip size="small" label={v.status} color={STATUS_COLOR[v.status]} />
            </TableCell>
            <TableCell>{v.configuration?.sessions.map((s) => s.id).join(', ') ?? 'Not configured'}</TableCell>
            <TableCell>{v.configuration?.statuses.join(', ') ?? '—'}</TableCell>
            <TableCell>
              {v.configuration?.correction_window_days !== undefined
                ? `${v.configuration.correction_window_days} days`
                : '—'}
            </TableCell>
            <TableCell align="right">
              {v.status === 'draft' && (
                <Box>
                  <Button size="small" variant="outlined" disabled={busy} onClick={() => onPublish(v.id)}>
                    Publish
                  </Button>
                </Box>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
