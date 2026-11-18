/**
 * Feature 40 FR-015 / FR-017 (Edge Cases: 200 percent text, long names):
 * a bounded data table that keeps data reachable at 360/768/1280 px and
 * 200 percent text.
 *
 * - Horizontal scroll is allowed only inside a labelled, keyboard-focusable
 *   region with a sticky identifier column, so no column is lost silently.
 * - Row actions are always visible buttons (never hover-only), at least
 *   48 x 48 CSS px, named with the row identifier ("Edit: Amina Yusuf").
 * - Long names are cut visually but the full name stays in the
 *   accessibility tree and in the action names.
 * - At most 100 rows; more is shown as a visible notice, never a silent cut.
 * - Row identity is stable (`data-row-id`, `aria-rowindex`) across pages.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import type { ReactNode } from 'react';
import { UX_COPY } from '@/lib/ux/ux-copy';
import { listName, UX_MAX_LIST_ROWS } from '@/lib/ux/ux-layout';

export interface UxTableColumn<R> {
  key: string;
  label: string;
  render: (row: R) => ReactNode;
  numeric?: boolean;
}

export interface UxRowAction<R> {
  label: string;
  onClick: (row: R) => void;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface ResponsiveDataTableProps<R> {
  caption: string;
  rows: ReadonlyArray<R>;
  getRowId: (row: R) => string;
  /** Text of the identifying column (e.g. full learner name). */
  getRowName: (row: R) => string;
  identifierLabel: string;
  columns: ReadonlyArray<UxTableColumn<R>>;
  rowActions?: ReadonlyArray<UxRowAction<R>>;
  loading?: boolean;
  /** What to do next when there are no rows. */
  emptyMessage: string;
  /** 1-based index of the first row on this page (keyset pages keep identity). */
  firstRowIndex?: number;
  totalRows?: number;
}

const VISUALLY_HIDDEN = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const;

const STICKY = {
  position: 'sticky',
  left: 0,
  zIndex: 1,
  bgcolor: 'background.paper',
  borderRight: 1,
  borderColor: 'divider',
} as const;

export function ResponsiveDataTable<R>({
  caption,
  rows,
  getRowId,
  getRowName,
  identifierLabel,
  columns,
  rowActions = [],
  loading = false,
  emptyMessage,
  firstRowIndex = 1,
  totalRows,
}: ResponsiveDataTableProps<R>) {
  const over = rows.length > UX_MAX_LIST_ROWS;
  const shown = over ? rows.slice(0, UX_MAX_LIST_ROWS) : rows;

  if (loading) {
    return (
      <Box role="status" aria-busy="true" aria-label={UX_COPY.table.loading} sx={{ display: 'grid', gap: 1 }}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} variant="rectangular" height={48} />
        ))}
      </Box>
    );
  }
  if (rows.length === 0) {
    return <Alert severity="info">{emptyMessage}</Alert>;
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
      {over ? <Alert severity="warning">{UX_COPY.table.truncatedTo100}</Alert> : null}
      <TableContainer
        role="region"
        aria-label={`${caption} (${UX_COPY.table.scrollHint})`}
        tabIndex={0}
        data-ux-table-scroll
        sx={{
          overflowX: 'auto',
          maxWidth: '100%',
          '&:focus-visible': { outline: (t) => `3px solid ${t.palette.primary.main}`, outlineOffset: 2 },
        }}
      >
        <Table aria-rowcount={totalRows ?? undefined} sx={{ minWidth: 'max-content' }}>
          <caption style={{ captionSide: 'top', textAlign: 'start', fontWeight: 600, padding: '8px 16px' }}>{caption}</caption>
          <TableHead>
            <TableRow>
              <TableCell scope="col" sx={{ ...STICKY, zIndex: 2 }}>
                {identifierLabel}
              </TableCell>
              {columns.map((c) => (
                <TableCell key={c.key} scope="col" align={c.numeric ? 'right' : 'left'}>
                  {c.label}
                </TableCell>
              ))}
              {rowActions.length > 0 ? <TableCell scope="col">{UX_COPY.table.actions}</TableCell> : null}
            </TableRow>
          </TableHead>
          <TableBody>
            {shown.map((row, i) => {
              const id = getRowId(row);
              const name = listName(getRowName(row));
              return (
                <TableRow key={id} data-row-id={id} aria-rowindex={firstRowIndex + i + 1}>
                  <TableCell component="th" scope="row" sx={STICKY} data-ux-identifier>
                    <Box
                      component="span"
                      aria-hidden="true"
                      data-ux-full-name={name.accessible}
                      sx={{
                        display: 'block',
                        maxWidth: 'min(16rem, 40vw)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {name.visible}
                    </Box>
                    <Box component="span" sx={VISUALLY_HIDDEN}>
                      {name.accessible}
                    </Box>
                  </TableCell>
                  {columns.map((c) => (
                    <TableCell key={c.key} align={c.numeric ? 'right' : 'left'}>
                      {c.render(row)}
                    </TableCell>
                  ))}
                  {rowActions.length > 0 ? (
                    <TableCell>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                        {rowActions.map((a) => (
                          <Button
                            key={a.label}
                            variant="outlined"
                            startIcon={a.icon}
                            disabled={a.disabled}
                            onClick={() => a.onClick(row)}
                            aria-label={`${a.label}: ${name.accessible}`}
                            sx={{ minHeight: 48, minWidth: 48 }}
                          >
                            {a.label}
                          </Button>
                        ))}
                      </Box>
                    </TableCell>
                  ) : null}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}

export default ResponsiveDataTable;
