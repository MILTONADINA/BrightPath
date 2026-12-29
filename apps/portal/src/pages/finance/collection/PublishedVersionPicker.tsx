/**
 * B1229-AC3: the issue screen's way to a version when the address names none.
 * Lists the published versions the caller may read
 * (GET finance/fee-policy-drafts?status=published); no version id is typed.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import { useInfiniteQuery } from '@tanstack/react-query';
import { listFeePolicies } from './collection-api';
import { classifyCollectionError } from './collection-errors';
import type { FeePolicyVersionRead } from './collection-types';
import { FeeLines, publishedText, versionReference, versionScope } from './fee-version-identity';
import { CollectionEmpty, CollectionLoading } from './CollectionStates';
import { TARGET_SX } from './CollectionStates.helpers';
import { PickerFailure, type PickerFailureKind } from './PickerFailure';

const failureKind = (error: unknown): PickerFailureKind => {
  const { kind } = classifyCollectionError(error, { mutation: false });
  return kind === 'disabled' || kind === 'denied' ? kind : 'error';
};

const summary = (version: FeePolicyVersionRead): string => {
  const { year, grade, school, complete } = versionScope(version);
  return [
    year,
    grade,
    school,
    version.currency ?? 'No currency set, cannot issue',
    ...(complete ? [] : ['A name is missing, cannot issue']),
  ].join(' · ');
};

const buttonName = (version: FeePolicyVersionRead): string => {
  const { year, grade, school } = versionScope(version);
  return `Issue invoices from ${version.name} version ${version.version_no ?? 'unknown'}, ${year}, ${grade}, ${school}, published ${publishedText(version)}, reference ${versionReference(version)}`;
};

export function PublishedVersionPicker({ onPick }: { onPick: (versionId: string) => void }) {
  const query = useInfiniteQuery({
    queryKey: ['finance-collection', 'issue-versions'],
    queryFn: ({ pageParam }) => listFeePolicies(pageParam, { status: 'published' }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.meta.hasMore ? last.meta.nextCursor : null),
    retry: false,
  });
  const rows = query.data?.pages.flatMap((page) => page.data) ?? [];
  return (
    <Box component="section" aria-labelledby="issue-versions-title">
      <Typography id="issue-versions-title" variant="h6" component="h2">
        Choose a published fee version
      </Typography>
      {query.isPending && <CollectionLoading label="Loading published versions" />}
      {query.isError && (
        <PickerFailure kind={failureKind(query.error)} onRetry={() => void query.refetch()} />
      )}
      {query.isSuccess && rows.length === 0 && (
        <CollectionEmpty title="No published fee versions yet">
          A version appears here after it is published and frozen.
        </CollectionEmpty>
      )}
      <List>
        {rows.map((version) => (
          <ListItem key={version.id} disableGutters sx={{ gap: 2, flexWrap: 'wrap' }}>
            <ListItemText
              primary={`${version.name} · version ${version.version_no ?? '—'}`}
              secondary={
                <>
                  {summary(version)} · published {publishedText(version)} · reference{' '}
                  {versionReference(version)}
                  <FeeLines version={version} />
                </>
              }
            />
            <Button
              variant="outlined"
              aria-label={buttonName(version)}
              disabled={!version.currency || !versionScope(version).complete}
              onClick={() => onPick(version.id)}
              sx={TARGET_SX}
            >
              Issue invoices
            </Button>
          </ListItem>
        ))}
      </List>
      {query.hasNextPage && (
        <Button
          onClick={() => void query.fetchNextPage()}
          disabled={query.isFetchingNextPage}
          sx={TARGET_SX}
        >
          Show more versions
        </Button>
      )}
    </Box>
  );
}
