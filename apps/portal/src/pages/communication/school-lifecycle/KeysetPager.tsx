import { Button, Stack } from '@mui/material';

interface Props {
  previousLabel: string;
  nextLabel: string;
  atStart: boolean;
  nextCursor: string | null | undefined;
  onPrevious: () => void;
  onNext: (cursor: string) => void;
}

export function KeysetPager({
  previousLabel,
  nextLabel,
  atStart,
  nextCursor,
  onPrevious,
  onNext,
}: Props) {
  if (atStart && !nextCursor) return null;
  return (
    <Stack direction="row" spacing={1}>
      <Button sx={{ minHeight: 48 }} disabled={atStart} onClick={onPrevious}>
        {previousLabel}
      </Button>
      <Button
        sx={{ minHeight: 48 }}
        disabled={!nextCursor}
        onClick={() => nextCursor && onNext(nextCursor)}
      >
        {nextLabel}
      </Button>
    </Stack>
  );
}
