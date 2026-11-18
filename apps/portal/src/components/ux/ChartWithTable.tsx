/**
 * Feature 40 FR-001 / Screen Requirements: a chart never carries meaning on
 * its own. The figure always renders a text summary and a data table with the
 * same values; the visual chart is hidden from assistive technology because
 * the table is its equivalent (no duplicated announcement).
 */
import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useId, type ReactNode } from 'react';
import { UX_COPY } from '@/lib/ux/ux-copy';

export interface ChartColumn<R> {
  key: keyof R & string;
  label: string;
  numeric?: boolean;
}

export interface ChartWithTableProps<R extends Record<string, string | number>> {
  title: string;
  /** Plain-language text equivalent of what the chart shows. */
  summary: string;
  /** The visual chart (e.g. a Recharts tree). */
  chart: ReactNode;
  columns: ReadonlyArray<ChartColumn<R>>;
  rows: ReadonlyArray<R>;
  rowKey: (row: R) => string;
  headingLevel?: 'h2' | 'h3' | 'h4';
}

export function ChartWithTable<R extends Record<string, string | number>>({
  title,
  summary,
  chart,
  columns,
  rows,
  rowKey,
  headingLevel = 'h2',
}: ChartWithTableProps<R>) {
  const summaryId = useId();
  const headingId = useId();
  if (summary.trim().length === 0) {
    throw new Error('ChartWithTable requires a text summary: a chart is never the only carrier of meaning.');
  }
  return (
    <Box
      component="figure"
      data-ux-chart-container
      aria-labelledby={headingId}
      sx={{ m: 0, display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 0 }}
    >
      <Typography id={headingId} variant="h6" component={headingLevel}>
        {title}
      </Typography>
      <Typography component="p" id={summaryId} data-ux-chart-equivalent>
        {summary}
      </Typography>
      <Box data-ux-chart aria-hidden="true" aria-describedby={summaryId} sx={{ width: '100%', minWidth: 0 }}>
        {chart}
      </Box>
      <Box
        sx={{ overflowX: 'auto', '&:focus-visible': { outline: (t) => `3px solid ${t.palette.primary.main}` } }}
        tabIndex={0}
        role="region"
        aria-label={`${title}: ${UX_COPY.chart.tableHeading}`}
      >
        <Table size="small">
          <caption style={{ captionSide: 'top', textAlign: 'start', fontWeight: 600 }}>
            {UX_COPY.chart.tableHeading}: {title}
          </caption>
          <TableHead>
            <TableRow>
              {columns.map((c) => (
                <TableCell key={c.key} scope="col" align={c.numeric ? 'right' : 'left'}>
                  {c.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={rowKey(r)}>
                {columns.map((c, i) =>
                  i === 0 ? (
                    <TableCell key={c.key} component="th" scope="row">
                      {r[c.key]}
                    </TableCell>
                  ) : (
                    <TableCell key={c.key} align={c.numeric ? 'right' : 'left'}>
                      {r[c.key]}
                    </TableCell>
                  ),
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </Box>
  );
}

export default ChartWithTable;
