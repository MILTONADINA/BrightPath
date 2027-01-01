import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { runReport, type SavedReport } from '@/lib/api/custom-reports';

/** One audited run per page asked for; nothing is cached or re-run quietly. */
export function ReportResults({ report }: { report: SavedReport }) {
  const [cursor, setCursor] = useState<string>();
  const run = useQuery({
    queryKey: ['custom-report-run', report.id, cursor],
    queryFn: () => runReport(report.id, cursor),
    retry: false,
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  if (run.isError)
    return <Alert severity="error">The report did not run. You may not read all its fields.</Alert>;
  if (!run.data) return <Typography>Running {report.name}</Typography>;
  const next = run.data.next_cursor;
  return (
    <Box>
      <TableContainer>
        <Table aria-label={`Results of ${report.name}`}>
          <TableHead>
            <TableRow>
              {run.data.columns.map((column) => (
                <TableCell key={column}>{column}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {run.data.rows.map((row) => (
              <TableRow key={row.id}>
                {row.values.map((value, index) => (
                  <TableCell key={run.data.columns[index]}>{value}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      {run.data.rows.length === 0 && <Typography>The report has no rows.</Typography>}
      <Button disabled={!next} onClick={() => next && setCursor(next)}>
        Next rows
      </Button>
    </Box>
  );
}
