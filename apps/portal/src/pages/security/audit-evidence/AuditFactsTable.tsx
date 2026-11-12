import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import type { AuditSearchItem } from '@/lib/api/auditEvidence';
import { AUDIT_EVIDENCE_COPY } from './audit-evidence-copy';

const C = AUDIT_EVIDENCE_COPY.search;

export function formatAuditTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('en');
}

function resourceLabel(row: AuditSearchItem): string {
  return row.resource_id ? `${row.resource_type} ${row.resource_id}` : row.resource_type;
}

/** Metadata only (no payload); collapses to cards under 600 px. */
export function AuditFactsTable({ rows }: { rows: AuditSearchItem[] }) {
  const theme = useTheme();
  const compact = useMediaQuery(theme.breakpoints.down('sm'));

  if (compact) {
    return (
      <Stack component="ul" aria-label={C.tableLabel} spacing={1} sx={{ listStyle: 'none', p: 0, m: 0 }}>
        {rows.map((row) => (
          <Card component="li" key={row.id} variant="outlined">
            <CardContent>
              <Typography sx={{ fontWeight: 600 }}>{row.action}</Typography>
              <Typography variant="body2">{formatAuditTime(row.created_at)}</Typography>
              <Typography variant="body2">
                {C.columns.resource}: {resourceLabel(row)}
              </Typography>
              <Typography variant="body2">
                {C.columns.actor}: {row.user_id ?? C.noActor}
              </Typography>
              <Typography variant="body2">
                {C.columns.outcome}: {row.status}
              </Typography>
            </CardContent>
          </Card>
        ))}
      </Stack>
    );
  }

  return (
    <TableContainer>
      <Table size="small" aria-label={C.tableLabel}>
        <TableHead>
          <TableRow>
            <TableCell scope="col">{C.columns.time}</TableCell>
            <TableCell scope="col">{C.columns.action}</TableCell>
            <TableCell scope="col">{C.columns.resource}</TableCell>
            <TableCell scope="col">{C.columns.actor}</TableCell>
            <TableCell scope="col">{C.columns.outcome}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell>{formatAuditTime(row.created_at)}</TableCell>
              <TableCell>{row.action}</TableCell>
              <TableCell sx={{ wordBreak: 'break-all' }}>{resourceLabel(row)}</TableCell>
              <TableCell sx={{ wordBreak: 'break-all' }}>{row.user_id ?? C.noActor}</TableCell>
              <TableCell>{row.status}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
