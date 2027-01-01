/**
 * Draft one link (feature 96 FR-013.b): a published cohort version and one of the
 * sections the server offers for it. Nothing is typed. Online-only.
 */
import { useState, type FormEvent } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { fetchSectionOptions, linksPath } from '@/lib/api/cohort-section-links';
import { useCohortChoices } from '../versions/academic-choice-hooks';
import { ServerChoiceField } from '../versions/ServerChoiceField';
import { useEnrolmentWrite } from './useEnrolmentWrite';

type Props = { school: string; online: boolean; onDrafted: () => void };

export function CohortLinkDraftForm({ school, online, onDrafted }: Props) {
  const [cohortId, setCohortId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [message, setMessage] = useState<{ severity: 'success' | 'error'; text: string } | null>(null);
  const cohorts = useCohortChoices(online, school);
  const options = useInfiniteQuery({
    queryKey: ['cohort-section-options', school, cohortId],
    enabled: online && !!cohortId,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => fetchSectionOptions(school, cohortId, pageParam),
    getNextPageParam: (last) => (last.meta.hasMore ? (last.meta.nextCursor ?? undefined) : undefined),
    retry: false,
  });
  const sections = {
    // The form itself is what the capability admits; this list has no gate of its own.
    blocked: null,
    choices: (options.data?.pages.flatMap((page) => page.data) ?? []).map((s) => ({
      value: s.id,
      label: s.class_name ? `${s.class_name}, ${s.name}` : s.name,
    })),
    loaded: options.data !== undefined,
    loading: options.isFetching,
    error: options.isError ? options.error : null,
    hasMore: options.hasNextPage,
    retry: () => void (options.data ? options.fetchNextPage() : options.refetch()),
    more: () => void options.fetchNextPage(),
  };
  const write = useEnrolmentWrite<unknown>();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    if (!cohortId || !sectionId) return setMessage({ severity: 'error', text: 'Choose a cohort and a section.' });
    const result = await write.send(
      linksPath(school),
      { cohort_version_id: cohortId, class_section_id: sectionId },
      true,
    );
    if (!result) return;
    if (result.saved === false) return setMessage({ severity: 'error', text: result.problem });
    setMessage({ severity: 'success', text: 'Link drafted. A named approver publishes it.' });
    onDrafted();
  }

  return (
    <Stack component="form" noValidate spacing={2} onSubmit={(event) => void submit(event)} aria-labelledby="draft-link-title">
      <Typography id="draft-link-title" component="h3" variant="subtitle1">
        Draft a link
      </Typography>
      <ServerChoiceField
        label="Cohort to link"
        value={cohortId}
        onChange={(value) => {
          setCohortId(value);
          setSectionId('');
        }}
        list={cohorts}
        emptyText="No published cohort yet."
      />
      <ServerChoiceField
        label="Class section"
        value={sectionId}
        onChange={setSectionId}
        list={{ ...sections, loading: !!cohortId && sections.loading }}
        emptyText="No class section fits this cohort."
        disabled={!cohortId}
      />
      {message && (
        <Alert severity={message.severity} role={message.severity === 'error' ? 'alert' : 'status'}>
          {message.text}
        </Alert>
      )}
      <Button type="submit" variant="contained" disabled={!online || write.state === 'busy'} sx={{ minHeight: 48 }}>
        Draft link
      </Button>
    </Stack>
  );
}
