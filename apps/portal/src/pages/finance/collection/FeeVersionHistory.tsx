/**
 * Published, frozen versions of one draft, newest first as the server
 * returns them, keyset-paged (at most 25 per page here, 100 server cap).
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { listDraftVersions } from './collection-api';
import { classifyCollectionError } from './collection-errors';
import {
  CollectionEmpty,
  CollectionFailureNotice,
  CollectionLoading,
  TARGET_SX,
} from './CollectionStates';

export function FeeVersionHistory({ draftId }: { draftId: string }) {
  const query = useInfiniteQuery({
    queryKey: ['finance-collection', 'draft-versions', draftId],
    queryFn: ({ pageParam }) => listDraftVersions(draftId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
    retry: false,
  });

  const rows = query.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <Box component="section" aria-labelledby={`versions-${draftId}`} sx={{ mt: 3 }}>
      <Typography id={`versions-${draftId}`} variant="h6" component="h3">
        Published versions
      </Typography>
      {query.isPending && <CollectionLoading label="Loading published versions" />}
      {query.isError && (
        <CollectionFailureNotice
          failure={classifyCollectionError(query.error, { mutation: false })}
          onRetry={() => void query.refetch()}
        />
      )}
      {query.isSuccess && rows.length === 0 && (
        <CollectionEmpty title="No published versions yet">
          A version appears here after it is published and frozen.
        </CollectionEmpty>
      )}
      {rows.length > 0 && (
        <Table size="small" aria-label="Published fee versions">
          <TableHead>
            <TableRow>
              <TableCell scope="col">Version</TableCell>
              <TableCell scope="col">Period</TableCell>
              <TableCell scope="col">Learner group</TableCell>
              <TableCell scope="col">Currency</TableCell>
              <TableCell scope="col">Published</TableCell>
              <TableCell scope="col">Invoices</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((v) => (
              <TableRow key={v.id}>
                <TableCell>{v.version}</TableCell>
                <TableCell>{v.period ?? 'Not set'}</TableCell>
                <TableCell>{v.cohort ?? 'Not set'}</TableCell>
                <TableCell>{v.currency ?? 'Not set'}</TableCell>
                <TableCell>
                  <Box component="time" dateTime={v.published_at}>
                    {new Date(v.published_at).toLocaleString()}
                  </Box>
                </TableCell>
                <TableCell>
                  <Button
                    component={RouterLink}
                    to={`/finance/collection/issue?version=${encodeURIComponent(v.id)}`}
                    aria-label={`Issue invoices from version ${v.version}`}
                    sx={TARGET_SX}
                  >
                    Issue invoices
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {query.hasNextPage && (
        <Button
          onClick={() => void query.fetchNextPage()}
          disabled={query.isFetchingNextPage}
          sx={{ ...TARGET_SX, mt: 1 }}
        >
          Show more versions
        </Button>
      )}
    </Box>
  );
}
