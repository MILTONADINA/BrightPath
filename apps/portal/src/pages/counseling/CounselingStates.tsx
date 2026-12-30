/**
 * Shared screen states for the counseling case screens (feature 10, Screen
 * Requirements): loading, empty, error, denied (404-equivalent), offline, a
 * status chip conveyed by text and icon, and a 25-row cursor pager.
 */
import type { ReactElement, ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import CloudOffOutlined from '@mui/icons-material/CloudOffOutlined';
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import { classifyCounselingError } from '@/lib/api/counseling-cases';
import { TOUCH_TARGET } from './counseling-states.shared';

export const OFFLINE_MESSAGE = 'Online required; nothing is saved on this device';

export function OfflineBanner() {
  return (
    <Alert severity="warning" icon={<CloudOffOutlined aria-hidden />} role="status">
      {OFFLINE_MESSAGE}
    </Alert>
  );
}

export function CounselingLoading({ label }: { label: string }) {
  return (
    <Box role="status" aria-busy="true" aria-label={label} sx={{ py: 2 }}>
      <Skeleton variant="text" width="40%" />
      <Skeleton variant="rectangular" height={48} sx={{ my: 1 }} />
      <Skeleton variant="rectangular" height={48} />
    </Box>
  );
}

export function CounselingEmpty({ message }: { message: string }) {
  return (
    <Typography sx={{ py: 3, color: 'text.secondary' }} role="status">
      {message}
    </Typography>
  );
}

/**
 * The 404-equivalent state. It never says whether the case, note or hold
 * exists, because the backend hides existence and the release profile admits
 * no counseling operation by default.
 */
export function CounselingDenied({ area }: { area: string }) {
  return (
    <Stack spacing={1} sx={{ py: 4 }} role="alert" aria-live="polite">
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <LockOutlined aria-hidden />
        <Typography variant="h6" component="p">
          Not available
        </Typography>
      </Stack>
      <Typography sx={{ color: 'text.secondary' }}>
        {area} is not available to you. If you think you need access, ask your school's
        counseling lead.
      </Typography>
    </Stack>
  );
}

export function CounselingErrorMessage({ onRetry }: { onRetry?: () => void }) {
  return (
    <Alert
      severity="error"
      role="alert"
      action={
        onRetry ? (
          <Button color="inherit" onClick={onRetry} sx={TOUCH_TARGET}>
            Try again
          </Button>
        ) : undefined
      }
    >
      Something went wrong while loading this. Nothing was changed.
    </Alert>
  );
}

interface QueryLike {
  isLoading: boolean;
  error: unknown;
  refetch?: () => unknown;
}

/**
 * Renders the shared state for a query, or the children once data is ready.
 * Offline wins over everything because no counseling data is kept locally.
 */
export function CounselingQueryState({
  query,
  area,
  online,
  children,
}: {
  query: QueryLike;
  area: string;
  online: boolean;
  children: ReactNode;
}) {
  if (!online) return <OfflineBanner />;
  if (query.isLoading) return <CounselingLoading label={`Loading ${area.toLowerCase()}`} />;
  if (query.error) {
    const { kind } = classifyCounselingError(query.error);
    if (kind === 'denied') return <CounselingDenied area={area} />;
    if (kind === 'offline') return <OfflineBanner />;
    return <CounselingErrorMessage onRetry={query.refetch ? () => query.refetch?.() : undefined} />;
  }
  return <>{children}</>;
}

const STATUS_LABELS: Record<string, { label: string; icon: ReactElement }> = {
  submitted: { label: 'Submitted', icon: <HourglassEmptyOutlined aria-hidden /> },
  PENDING: { label: 'Pending', icon: <HourglassEmptyOutlined aria-hidden /> },
  APPROVED: { label: 'Approved', icon: <CheckCircleOutlined aria-hidden /> },
  REJECTED: { label: 'Rejected', icon: <BlockOutlined aria-hidden /> },
  ACTIVE: { label: 'Active', icon: <LockOutlined aria-hidden /> },
  RELEASED: { label: 'Released', icon: <CheckCircleOutlined aria-hidden /> },
  SHARED: { label: 'Shared', icon: <CheckCircleOutlined aria-hidden /> },
  WITHDRAWN: { label: 'Withdrawn', icon: <BlockOutlined aria-hidden /> },
  RECORDED: { label: 'Recorded', icon: <CheckCircleOutlined aria-hidden /> },
};

/** Status by text and icon, never by color alone. */
export function CounselingStatusChip({ status }: { status: string }) {
  const known: { label: string; icon?: ReactElement } = STATUS_LABELS[status] ?? {
    label: status,
  };
  return (
    <Chip
      size="medium"
      variant="outlined"
      icon={known.icon}
      label={known.label}
      data-testid="counseling-status-chip"
    />
  );
}

export function CursorPagerControls({
  page,
  nextCursor,
  onNext,
  onBack,
}: {
  page: number;
  nextCursor: string | null;
  onNext: (cursor: string | null) => void;
  onBack: () => void;
}) {
  return (
    <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end', pt: 1 }}>
      <Button onClick={onBack} disabled={page <= 1} sx={TOUCH_TARGET}>
        Previous page
      </Button>
      <Button onClick={() => onNext(nextCursor)} disabled={!nextCursor} sx={TOUCH_TARGET}>
        Next page
      </Button>
    </Stack>
  );
}
