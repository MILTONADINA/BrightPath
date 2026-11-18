import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import LmsQuizList from './LmsQuizList';
import LmsQuizPublishDialog from './LmsQuizPublishDialog';
import { lmsQuizListKey, useLmsQuizList, useLmsSchoolTimezone } from './useLmsQuizList';
import {
  LMS_QUIZ_COPY,
  uncheckedReadiness,
  type LmsQuizPublication,
  type LmsQuizPublishContext,
  type LmsQuizReadiness,
  type LmsQuizSummary,
} from './lmsQuizTypes';

/**
 * Feature 70 US-70.1 portal section (FR-001). Deny by default: until the server affirmatively
 * returns the quiz list the section shows a neutral "not available" state that never confirms
 * or denies that any quiz exists.
 *
 * No route yet supplies a pre-publish readiness verdict, the cohort size before publishing, the
 * draft base version or the calendar version, so readiness stays "not checked" and the publish
 * context stays null: Publish is disabled until those sources exist (open questions, s70).
 */

const NO_READINESS_SOURCE: LmsQuizReadiness = uncheckedReadiness();
const NO_PUBLISH_CONTEXT: LmsQuizPublishContext | null = null;

export function LmsQuizNotAvailable() {
  return (
    <Box role="status" sx={{ py: 3 }}>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>{LMS_QUIZ_COPY.notAvailable}</Typography>
    </Box>
  );
}

export default function LmsQuizSection() {
  const list = useLmsQuizList();
  if (!list.available || !list.organizationId) {
    if (list.query.isLoading) {
      return (
        <Box role="status" aria-live="polite" sx={{ py: 3 }}>
          <Typography variant="body2">Loading…</Typography>
        </Box>
      );
    }
    return <LmsQuizNotAvailable />;
  }
  return <LmsQuizAvailableSection list={list} organizationId={list.organizationId} />;
}

/** Rendered only after an affirmative list; the school zone is read only from here on. */
function LmsQuizAvailableSection({
  list,
  organizationId,
}: {
  list: ReturnType<typeof useLmsQuizList>;
  organizationId: string;
}) {
  const { query, items } = list;
  const timezone = useLmsSchoolTimezone();
  const queryClient = useQueryClient();
  const [target, setTarget] = useState<LmsQuizSummary | null>(null);
  const [published, setPublished] = useState<string | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const closeDialog = () => {
    setTarget(null);
    // Focus goes back to the control that opened the dialog (WCAG 2.4.3).
    const trigger = returnFocusRef.current;
    requestAnimationFrame(() => trigger?.focus());
  };

  const handlePublished = (publication: LmsQuizPublication) => {
    closeDialog();
    setPublished(LMS_QUIZ_COPY.published(publication.cohort_size));
    void queryClient.invalidateQueries({ queryKey: lmsQuizListKey(organizationId) });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {published && (
        <Alert severity="success" role="status" onClose={() => setPublished(null)}>
          {published}
        </Alert>
      )}
      <LmsQuizList
        items={items}
        timezone={timezone}
        loading={false}
        loadMoreError={query.isFetchNextPageError}
        hasMore={query.hasNextPage}
        loadingMore={query.isFetchingNextPage}
        onLoadMore={() => void query.fetchNextPage()}
        onPublish={(quiz) => {
          setPublished(null);
          returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          setTarget(quiz);
        }}
      />
      {target && (
        <LmsQuizPublishDialog
          open
          key={target.publication_id}
          quiz={target}
          organizationId={organizationId}
          timezone={timezone}
          context={NO_PUBLISH_CONTEXT}
          readiness={NO_READINESS_SOURCE}
          onClose={closeDialog}
          onPublished={handlePublished}
        />
      )}
    </Box>
  );
}
