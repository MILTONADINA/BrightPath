import { useState } from 'react';
import { Alert, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { useInfiniteQuery } from '@tanstack/react-query';
import { markLabel, readCorrectionSheet, type SheetMark } from '@/lib/api/attendance-corrections';
import { CorrectMarkDialog } from './CorrectMarkDialog';
import { refusalText } from './correction-refusal';

const NOTICE = {
  recorded: 'The correction was recorded. The original mark is kept.',
  waiting: 'The correction is waiting for a second person.',
};

export function CorrectionSheetView({ personKey, recordId }: { personKey: string; recordId: string }) {
  const [chosen, setChosen] = useState<SheetMark | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const query = useInfiniteQuery({
    queryKey: ['attendance-correction-sheet', personKey, recordId],
    queryFn: ({ pageParam }) => readCorrectionSheet(recordId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.marks.meta.nextCursor ?? undefined,
    retry: false,
    gcTime: 0,
  });
  if (query.isPending) return <CircularProgress aria-label="Loading register" />;
  const head = query.data?.pages[0];
  if (query.isError || !head) {
    return (
      <>
        <Alert severity="error">{refusalText(query.error)}</Alert>
        <Button sx={{ minHeight: 48 }} onClick={() => void query.refetch()}>Retry</Button>
      </>
    );
  }
  const marks = query.data.pages.flatMap((p) => p.marks.data);
  const locked = head.register_status === 'approved'
    ? 'This register is approved. It must be reopened with a reason before a mark can be corrected.'
    : !head.window_open
      ? (head.window_closes_at
        ? 'The published correction window for this register has closed.'
        : 'No attendance policy with a correction window is published. Publish one to correct marks.')
      : null;
  return (
    <Stack component="section" aria-label="Register marks" spacing={2} sx={{ alignItems: 'flex-start' }}>
      <Typography variant="h6">Register of {head.date}</Typography>
      {locked && <Alert severity="warning">{locked}</Alert>}
      {notice && <Alert severity="success">{notice}</Alert>}
      {marks.length === 0 && <Typography>This register has no marks.</Typography>}
      {marks.map((mark) => (
        <Stack key={mark.student_id} spacing={0.5} sx={{ alignItems: 'flex-start' }}>
          <Typography>{mark.learner_name}: {markLabel(mark.status)}</Typography>
          {mark.history.length > 0 && (
            <Typography variant="body2">
              First marked {markLabel(mark.original_status)}.{' '}
              {mark.history.map((v) => `Then ${markLabel(v.status)}: ${v.reason}`).join(' ')}
            </Typography>
          )}
          {mark.pending && <Typography variant="body2">A correction is waiting for approval.</Typography>}
          {!locked && !mark.pending && (
            <Button sx={{ minHeight: 48 }} onClick={() => { setNotice(null); setChosen(mark); }}>
              Correct {mark.learner_name}
            </Button>
          )}
        </Stack>
      ))}
      {query.hasNextPage && (
        <Button sx={{ minHeight: 48 }} disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
          Load more learners
        </Button>
      )}
      {chosen && (
        <CorrectMarkDialog
          personKey={personKey} recordId={recordId} mark={chosen} secondPerson={head.second_person_required}
          onClose={(sent) => {
            setChosen(null);
            if (sent) setNotice(NOTICE[sent]);
            void query.refetch();
          }}
        />
      )}
    </Stack>
  );
}
