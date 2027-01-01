import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';

export function PagedTable({
  label,
  headings,
  rows,
  list,
  empty,
}: {
  label: string;
  headings: string[];
  rows: Array<{ id: string; cells: string[] }>;
  list: { busy: boolean; failure: string | null; hasMore: boolean; more: () => void };
  empty: string;
}) {
  return (
    <Box>
      {list.failure && <Alert severity="error">{list.failure}</Alert>}
      <TableContainer>
        <Table size="small" aria-label={label}>
          <TableHead>
            <TableRow>
              {headings.map((heading) => (
                <TableCell key={heading}>{heading}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                {row.cells.map((cell, index) => (
                  <TableCell key={headings[index]}>{cell}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      {list.busy && <CircularProgress size={24} aria-label="Loading" />}
      {!list.busy && !list.failure && rows.length === 0 && <Typography>{empty}</Typography>}
      {list.hasMore && (
        <Button onClick={list.more} disabled={list.busy}>
          Load more
        </Button>
      )}
    </Box>
  );
}
