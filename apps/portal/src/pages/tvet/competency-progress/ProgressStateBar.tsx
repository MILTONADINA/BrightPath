/**
 * Stacked state bar with a text legend and a data-table alternative (FR-011,
 * WCAG 2.2 AA). The bar is decorative for assistive technology; the legend
 * and the table carry every count as text. Each state is a separate segment:
 * nothing is merged into "not yet competent".
 */
import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import type { CompetencyProgress } from '@/hooks/useTvet/competencyProgress';
import { COUNT_COLOURS, COUNT_LABELS, COUNT_ORDER } from './progress-copy';

export function ProgressStateBar({ progress }: { progress: CompetencyProgress }) {
  const { counts, denominator } = progress;
  const present = COUNT_ORDER.filter((k) => counts[k] > 0);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Box
        aria-hidden="true"
        data-testid="progress-bar"
        sx={{ display: 'flex', height: 16, borderRadius: 1, overflow: 'hidden', bgcolor: 'action.hover' }}
      >
        {present.map((k) => (
          <Box
            key={k}
            data-state={k}
            sx={{ width: `${(100 * counts[k]) / denominator}%`, bgcolor: COUNT_COLOURS[k] }}
          />
        ))}
      </Box>
      <Box component="ul" aria-label="Legend" sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, m: 0, p: 0, listStyle: 'none' }}>
        {COUNT_ORDER.map((k) => (
          <Box component="li" key={k} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <Box aria-hidden="true" sx={{ width: 12, height: 12, borderRadius: 0.5, bgcolor: COUNT_COLOURS[k] }} />
            <Typography variant="body2">
              {COUNT_LABELS[k]}: {counts[k]}
            </Typography>
          </Box>
        ))}
      </Box>
      <Table size="small" aria-labelledby="progress-counts-caption">
        <caption id="progress-counts-caption">
          Count per state, out of {denominator} competencies
        </caption>
        <TableHead>
          <TableRow>
            <TableCell component="th" scope="col">State</TableCell>
            <TableCell component="th" scope="col" align="right">Count</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {COUNT_ORDER.map((k) => (
            <TableRow key={k} data-testid={`count-${k}`}>
              <TableCell component="th" scope="row">{COUNT_LABELS[k]}</TableCell>
              <TableCell align="right">{counts[k]}</TableCell>
            </TableRow>
          ))}
          <TableRow>
            <TableCell component="th" scope="row" sx={{ fontWeight: 600 }}>All competencies (denominator)</TableCell>
            <TableCell align="right" sx={{ fontWeight: 600 }} data-testid="count-denominator">{denominator}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </Box>
  );
}
