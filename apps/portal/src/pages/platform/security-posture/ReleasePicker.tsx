/**
 * The published release manifests a record can name, picked from pages. With
 * none published the form cannot send; nothing here publishes one.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { EvidenceStepUp } from './EvidenceStepUp';
import { fetchPublishedReleases, type PublishedRelease } from './release-evidence-api';
import { CODES, asPostureError } from './security-posture-api';
import { PanelSkeleton, PostureErrorAlert } from './SecurityPostureParts';

interface Props {
  picked: PublishedRelease | null;
  onPick: (release: PublishedRelease) => void;
}

export function ReleasePicker({ picked, onPick }: Props) {
  const [cursor, setCursor] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ['security-posture', 'published-releases', cursor],
    queryFn: () => fetchPublishedReleases(cursor),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const code = asPostureError(query.error)?.code;
  const reload = () => void query.refetch();

  if (query.isPending) return <PanelSkeleton label="Loading published releases" />;
  if (code === CODES.stepUpRequired) return <EvidenceStepUp onConfirmed={reload} />;
  if (code === CODES.capabilityDenied)
    return <Alert severity="info">Recording needs the release evidence record duty.</Alert>;
  if (query.isError) return <PostureErrorAlert error={query.error} onRetry={reload} />;

  const { items, next_cursor } = query.data;
  return (
    <Stack spacing={1}>
      <Typography component="h3" variant="subtitle1">
        Release manifest
      </Typography>
      {items.length === 0 && !cursor && !next_cursor && (
        <Alert severity="warning">
          No release manifest has been published, so no evidence can be recorded yet.
        </Alert>
      )}
      {items.map((release) => (
        <Button
          key={release.manifest_id}
          variant={picked?.manifest_id === release.manifest_id ? 'contained' : 'outlined'}
          aria-pressed={picked?.manifest_id === release.manifest_id}
          onClick={() => onPick(release)}
          sx={{ overflowWrap: 'anywhere', minHeight: 48 }}
        >
          {release.manifest_id} · generation {release.generation}
        </Button>
      ))}
      <Stack direction="row" spacing={1}>
        {cursor && <Button onClick={() => setCursor(null)}>First page of releases</Button>}
        {next_cursor && <Button onClick={() => setCursor(next_cursor)}>More releases</Button>}
      </Stack>
    </Stack>
  );
}
