/**
 * FR-006 Catalogue view (features/feature-23-library.md, Screen Requirements).
 * Titles with availability derived by the backend, cursor paging, and the five
 * named states: loading, empty, error with request id, offline, denied.
 * MUI only; status is text plus icon, never colour alone.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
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
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import BlockIcon from '@mui/icons-material/Block';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useLibraryCatalogue } from '@/hooks/useLibraryCatalogue';
import {
  classifyCatalogueError,
  type CatalogueTitle,
} from '@/lib/api/library/catalogue';

function Availability({ title }: { title: CatalogueTitle }) {
  if (title.copies_total === 0) {
    return <Typography component="span">No copies registered</Typography>;
  }
  const available = title.copies_available > 0;
  const Icon = available ? CheckCircleOutlineIcon : BlockIcon;
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
      <Icon fontSize="small" aria-hidden="true" />
      <Typography component="span">
        {available
          ? `${title.copies_available} of ${title.copies_total} copies available`
          : `None available (${title.copies_total} copies)`}
      </Typography>
    </Box>
  );
}

export default function LibraryCatalogue() {
  const online = useOnlineStatus();
  const query = useLibraryCatalogue();
  const pages = query.data?.pages ?? [];
  const titles = pages.flatMap((page) => page.titles);
  const total = pages.length > 0 ? pages[pages.length - 1].total : undefined;
  // A loaded or extended page is a status message (WCAG 4.1.3): say how many are shown.
  const shown = typeof total === 'number' && total >= titles.length
    ? `Titles shown: ${titles.length} of ${total}`
    : `Titles shown: ${titles.length}`;
  const failure = query.error ? classifyCatalogueError(query.error, online) : null;

  return (
    <Box component="section" aria-labelledby="library-catalogue-heading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id="library-catalogue-heading" component="h1" variant="h5">
        Library catalogue
      </Typography>

      {!online && (
        <Alert severity="warning" role="status">
          You are offline. Nothing is saved or queued; reconnect to load the catalogue.
        </Alert>
      )}

      {query.isPending && !failure && (
        <Box role="status" aria-live="polite" sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 160 }}>
          <CircularProgress size={24} aria-hidden="true" />
          <Typography>Loading titles</Typography>
        </Box>
      )}

      {failure?.kind === 'denied' && (
        <Alert severity="error" role="alert">
          <AlertTitle>Access denied</AlertTitle>
          You do not have access to the library catalogue.
        </Alert>
      )}

      {failure && failure.kind !== 'denied' && (
        <Alert
          severity="error"
          role="alert"
          action={
            <Button color="inherit" size="small" onClick={() => void query.refetch()}>
              Try again
            </Button>
          }
        >
          <AlertTitle>The catalogue could not be loaded</AlertTitle>
          {failure.requestId ? `Request ID: ${failure.requestId}` : 'No request ID was returned.'}
        </Alert>
      )}

      {!query.isPending && !failure && titles.length === 0 && (
        <Typography role="status">No titles yet</Typography>
      )}

      {titles.length > 0 && (
        <TableContainer>
          <Table size="medium" aria-label="Library titles">
            <TableHead>
              <TableRow>
                <TableCell scope="col">Title</TableCell>
                <TableCell scope="col">Author</TableCell>
                <TableCell scope="col">Category</TableCell>
                <TableCell scope="col">Availability</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {titles.map((title) => (
                <TableRow key={title.id}>
                  <TableCell component="th" scope="row" lang={title.language || undefined} sx={{ overflowWrap: 'anywhere' }}>
                    {title.title}
                  </TableCell>
                  <TableCell sx={{ overflowWrap: 'anywhere' }}>{title.author ?? 'Not recorded'}</TableCell>
                  <TableCell>{title.category}</TableCell>
                  <TableCell>
                    <Availability title={title} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {titles.length > 0 && (
        <Typography role="status" variant="body2">
          {shown}
        </Typography>
      )}

      {query.hasNextPage && (
        <Button
          variant="outlined"
          sx={{ alignSelf: 'flex-start', minHeight: 48, minWidth: 48 }}
          disabled={query.isFetchingNextPage || !online}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? 'Loading more titles' : 'Load more titles'}
        </Button>
      )}
    </Box>
  );
}
