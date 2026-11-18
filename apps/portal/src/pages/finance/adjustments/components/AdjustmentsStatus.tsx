/**
 * Shared state views for feature 18 screens (FR-007): loading, empty, error
 * with request id, offline (nothing queued) and denied. Every status is given
 * by text and an icon, never by colour alone.
 */
import type { ReactElement, ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import WifiOffIcon from '@mui/icons-material/WifiOff';
import type { FinanceAdjustmentsFailure } from '@/lib/api/financial/finance-adjustments/errors';
import { failureText } from './failure-text-helper';

export function FailureNotice({ failure }: { failure: FinanceAdjustmentsFailure }) {
  const text = failureText(failure);
  const icon =
    failure.kind === 'denied' ? (
      <LockOutlinedIcon />
    ) : failure.kind === 'offline' ? (
      <WifiOffIcon />
    ) : failure.kind === 'indeterminate' ? (
      <HelpOutlineIcon />
    ) : (
      <ErrorOutlineIcon />
    );
  return (
    <Alert severity={text.severity} icon={icon} sx={{ my: 2 }}>
      <AlertTitle>{text.title}</AlertTitle>
      <Typography variant="body2">{text.body}</Typography>
      <Typography variant="body2" sx={{ mt: 1 }}>
        {failure.requestId
          ? `Request ID: ${failure.requestId}`
          : 'No request ID was received.'}
      </Typography>
      <Typography variant="body2">{`Code: ${failure.code}`}</Typography>
    </Alert>
  );
}

export function OfflineBanner({ online }: { online: boolean }) {
  if (online) return null;
  return (
    <Alert severity="warning" icon={<WifiOffIcon />} role="status" sx={{ my: 2 }}>
      <AlertTitle>You are offline</AlertTitle>
      Nothing on this page is saved or queued to send later. Actions that send
      to the server are turned off until you are online again.
    </Alert>
  );
}

export function DeniedNotice({ what }: { what: string }) {
  return (
    <Alert severity="warning" icon={<LockOutlinedIcon />} sx={{ my: 2 }}>
      <AlertTitle>Not available to you</AlertTitle>
      {`You do not have access to ${what}, or it is not enabled for your school.`}
    </Alert>
  );
}

export function LoadingState({ label }: { label: string }) {
  return (
    <Box role="status" aria-live="polite" sx={{ display: 'flex', alignItems: 'center', gap: 2, my: 3 }}>
      <CircularProgress size={24} aria-hidden="true" />
      <Typography>{label}</Typography>
    </Box>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <Alert severity="info" icon={<InboxOutlinedIcon />} role="status" sx={{ my: 2 }}>
      {message}
    </Alert>
  );
}

export type StatusTone = 'done' | 'waiting' | 'stopped' | 'unknown';

const TONE_ICON: Readonly<Record<StatusTone, ReactElement>> = {
  done: <CheckCircleOutlineIcon />,
  waiting: <HourglassEmptyIcon />,
  stopped: <BlockIcon />,
  unknown: <HelpOutlineIcon />,
};

const TONE_COLOR = {
  done: 'success',
  waiting: 'info',
  stopped: 'default',
  unknown: 'warning',
} as const;

/** Status as a text label with an icon; colour only repeats the text. */
export function StatusLabel({ tone, label }: { tone: StatusTone; label: string }) {
  return (
    <Chip
      icon={TONE_ICON[tone]}
      label={`Status: ${label}`}
      color={TONE_COLOR[tone]}
      variant="outlined"
      sx={{ fontWeight: 600 }}
    />
  );
}

/** A labelled list of exact values (definition list). */
export function ValueList({ items }: { items: ReadonlyArray<readonly [string, ReactNode]> }) {
  return (
    <Box
      component="dl"
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: 'minmax(12rem, max-content) 1fr' },
        columnGap: 3,
        rowGap: 1,
        my: 2,
        '& dt': { fontWeight: 600 },
        '& dd': { m: 0, overflowWrap: 'anywhere' },
      }}
    >
      {items.map(([label, value]) => (
        <Box key={label} sx={{ display: 'contents' }}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </Box>
      ))}
    </Box>
  );
}

/** Page frame: one h1, a description and the offline banner. */
export function AdjustmentsPageShell(props: {
  id: string;
  title: string;
  description: string;
  online: boolean;
  children: ReactNode;
}) {
  return (
    <Box component="section" aria-labelledby={props.id} sx={{ p: { xs: 2, md: 3 }, maxWidth: 1100 }}>
      <Typography id={props.id} variant="h4" component="h1" gutterBottom>
        {props.title}
      </Typography>
      <Typography sx={{ mb: 2 }}>{props.description}</Typography>
      <OfflineBanner online={props.online} />
      {props.children}
    </Box>
  );
}
