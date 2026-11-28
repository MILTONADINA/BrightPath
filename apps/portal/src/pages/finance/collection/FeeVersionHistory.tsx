/**
 * Published, frozen versions (FR-016) read from the declared fee-policy list:
 * `GET /finance/fee-policy-drafts?academic_year_id=…&status=published`, keyset
 * paged by `meta.nextCursor`. The list has no policy filter, so this table
 * states that it shows every published version in the same academic year and
 * names its policy per row. Nothing is derived client-side.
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
import { listPublishedVersions } from './collection-api';
import { classifyCollectionError } from './collection-errors';
import type { FeePolicyVersion } from './collection-types';
import {
  CollectionEmpty,
  CollectionFailureNotice,
  CollectionLoading,
} from './CollectionStates';
import { TARGET_SX } from './CollectionStates.helpers';

const cohortText = (version: FeePolicyVersion): string =>
  version.cohort_all_grades
    ? 'All grade levels'
    : version.cohort_grade_level_id ?? 'Not set';

export function FeeVersionHistory({ draft }: { draft: FeePolicyVersion }) {
  const query = useInfiniteQuery({
    queryKey: ['finance-collection', 'published-versions', draft.academic_year_id],
    queryFn: ({ pageParam }) => listPublishedVersions(draft.academic_year_id, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.meta.hasMore ? last.meta.nextCursor : null),
    retry: false,
  });

  const rows = query.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <Box component="section" aria-labelledby={`versions-${draft.id}`} sx={{ mt: 3 }}>
      <Typography id={`versions-${draft.id}`} variant="h6" component="h3">
        Published versions in this academic year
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
              <TableCell scope="col">Policy</TableCell>
              <TableCell scope="col">Version</TableCell>
              <TableCell scope="col">Learner group</TableCell>
              <TableCell scope="col">Currency</TableCell>
              <TableCell scope="col">Published</TableCell>
              <TableCell scope="col">Invoices</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((v) => (
              <TableRow key={v.id}>
                <TableCell>{v.name}</TableCell>
                <TableCell>{v.version_no ?? '—'}</TableCell>
                <TableCell>{cohortText(v)}</TableCell>
                <TableCell>{v.currency ?? 'Not set'}</TableCell>
                <TableCell>
                  {v.published_at ? (
                    <Box component="time" dateTime={v.published_at}>
                      {new Date(v.published_at).toLocaleString()}
                    </Box>
                  ) : (
                    'Not recorded'
                  )}
                </TableCell>
                <TableCell>
                  <Button
                    component={RouterLink}
                    to={`/finance/collection/issue?version=${encodeURIComponent(v.id)}`}
                    aria-label={`Issue invoices from version ${v.version_no ?? 'unknown'}`}
                    disabled={!v.currency}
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
