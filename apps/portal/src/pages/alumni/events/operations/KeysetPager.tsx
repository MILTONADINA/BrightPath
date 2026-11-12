/**
 * Server keyset paging for feature 46 lists (limit <= 100, default 25).
 * The cursor stack lets an operator go back without offset arithmetic.
 */
import { useCallback, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { TARGET_SX } from './OperationsUi';

export function useKeysetCursor() {
  const [stack, setStack] = useState<Array<string | null>>([null]);
  const cursor = stack[stack.length - 1];
  const next = useCallback((nextCursor: string) => setStack((s) => [...s, nextCursor]), []);
  const prev = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);
  const reset = useCallback(() => setStack([null]), []);
  return { cursor, page: stack.length, next, prev, reset };
}

export function KeysetPager({
  page,
  nextCursor,
  onNext,
  onPrev,
  label,
}: {
  page: number;
  nextCursor: string | null | undefined;
  onNext: (cursor: string) => void;
  onPrev: () => void;
  label: string;
}) {
  return (
    <Box component="nav" aria-label={`${label} pages`} sx={{ display: 'flex', alignItems: 'center', gap: 2, justifyContent: 'flex-end', mt: 2 }}>
      <Button onClick={onPrev} disabled={page <= 1} sx={TARGET_SX}>Previous page</Button>
      <Typography aria-live="polite">{`Page ${page}`}</Typography>
      <Button onClick={() => nextCursor && onNext(nextCursor)} disabled={!nextCursor} sx={TARGET_SX}>
        Next page
      </Button>
    </Box>
  );
}
