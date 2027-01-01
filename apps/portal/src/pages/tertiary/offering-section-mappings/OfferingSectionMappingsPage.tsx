/**
 * Feature 89 FR-021 (J086): which class section each course offering is taught
 * in. A wrong mapping is ended and a new one made.
 */
import { useState } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import { ReadFailure, WriteFailure } from '@/components/tertiary/request-feedback';
import { useAuth } from '@/contexts/AuthContext';
import { endMapping, listMappings } from '@/lib/api/tertiary-offering-section-mappings';
import { MappingForm } from './MappingForm';

function Mappings({ organizationId }: { organizationId: string }) {
  const client = useQueryClient();
  const [intentId] = useState(() => crypto.randomUUID());
  const mappings = useInfiniteQuery({
    queryKey: ['offering-section-mappings', organizationId],
    queryFn: ({ pageParam }) => listMappings(organizationId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
  const end = useMutation({
    mutationFn: endMapping,
    onSuccess: () => client.invalidateQueries({ queryKey: ['offering-section-mappings'] }),
  });

  if (mappings.isError) return <ReadFailure error={mappings.error} onRetry={() => void mappings.refetch()} />;
  if (mappings.isPending) return <Typography role="status">Loading mappings</Typography>;
  const items = mappings.data.pages.flatMap((each) => each.items);

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <WriteFailure error={end.error} />
      {items.length === 0 && <Typography>No offering is mapped to a class section yet.</Typography>}
      {items.map((mapping) => (
        <Card key={mapping.id} variant="outlined">
          <CardContent sx={{ display: 'grid', gap: 1 }}>
            <Typography variant="h6" component="h3">{mapping.offering_label}</Typography>
            <Typography variant="body2">{`Class section: ${mapping.class_section_name}`}</Typography>
            <Typography variant="body2">
              {mapping.confirmed_at ? 'In force' : 'Awaiting confirmation by another person'}
            </Typography>
            <Button
              variant="outlined"
              disabled={end.isPending}
              aria-label={`End mapping of ${mapping.offering_label} to ${mapping.class_section_name}`}
              onClick={() =>
                end.mutate({ id: mapping.id, organization_id: organizationId, intent_id: `${intentId}:${mapping.id}` })
              }
              sx={{ minHeight: 48, justifySelf: 'start' }}
            >
              End mapping
            </Button>
          </CardContent>
        </Card>
      ))}
      {mappings.hasNextPage && (
        <Button onClick={() => void mappings.fetchNextPage()} sx={{ minHeight: 48, justifySelf: 'start' }}>
          Load more
        </Button>
      )}
    </Box>
  );
}

export default function OfferingSectionMappingsPage() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  return (
    <Box sx={{ p: { xs: 2, md: 3 }, display: 'grid', gap: 3, maxWidth: 900 }}>
      <Typography variant="h4" component="h1">Offering sections</Typography>
      {organizationId ? (
        <>
          <Typography variant="h5" component="h2">Map an offering</Typography>
          <MappingForm key={organizationId} organizationId={organizationId} />
          <Typography variant="h5" component="h2">Mappings</Typography>
          <Mappings organizationId={organizationId} />
        </>
      ) : (
        <Typography role="alert">Choose a school first.</Typography>
      )}
    </Box>
  );
}
