/**
 * Shared loading / empty / error / denied / offline states for the feature 74
 * views. Status is always text (never colour alone); errors carry the typed
 * correction in plain language and link each correction to its field.
 */
import { Alert, AlertTitle, Box, Link, List, ListItem, Skeleton, Typography } from '@mui/material';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import LockIcon from '@mui/icons-material/Lock';
import { visuallyHidden } from '@mui/utils';
import type { ExchangeProblem } from '@/lib/api/provider-data-exchange';
import { correctionCopy, correctionLine, problemTitle } from './exchange-copy';

export function ExchangeLoading({ label }: { label: string }) {
  return (
    <Box role="status" aria-live="polite" aria-busy="true" sx={{ py: 2 }}>
      <Typography sx={visuallyHidden}>{label}</Typography>
      <Skeleton variant="rectangular" height={32} sx={{ mb: 1 }} />
      <Skeleton variant="rectangular" height={32} sx={{ mb: 1 }} />
      <Skeleton variant="rectangular" height={32} />
    </Box>
  );
}

export function ExchangeEmpty({ message }: { message: string }) {
  return (
    <Box role="status" sx={{ py: 4, textAlign: 'center' }}>
      <Typography color="text.secondary">{message}</Typography>
    </Box>
  );
}

export function OfflineBanner() {
  return (
    <Alert severity="warning" icon={<CloudOffIcon />} role="status" sx={{ mb: 2 }}>
      <AlertTitle>You are offline</AlertTitle>
      Exports and submissions need a connection. Nothing is saved to send later.
    </Alert>
  );
}

/** Denied page: names the missing capability and nothing else. */
export function ExchangeDenied({ capability }: { capability: string | null }) {
  return (
    <Alert severity="info" icon={<LockIcon />} role="alert" sx={{ my: 2 }}>
      <AlertTitle>You do not have access to this</AlertTitle>
      {capability
        ? `This needs the "${capability}" permission, which has not been granted to your role.`
        : 'This needs a permission that has not been granted to your role.'}
    </Alert>
  );
}

interface ProblemProps {
  problem: ExchangeProblem;
  /** Maps a correction field to the id of the form field it concerns. */
  fieldIds?: Record<string, string>;
}

/** Error summary: typed correction in plain language, each correction linked to its field. */
export function ExchangeProblemAlert({ problem, fieldIds = {} }: ProblemProps) {
  if (problem.kind === 'denied') return <ExchangeDenied capability={problem.capability} />;
  if (problem.kind === 'offline') return <OfflineBanner />;
  if (problem.kind === 'disabled') {
    return (
      <Alert severity="info" role="alert" sx={{ my: 2 }}>
        <AlertTitle>{problemTitle(problem)}</AlertTitle>
        This operation is switched off for your school. Nothing was sent.
      </Alert>
    );
  }
  if (problem.kind === 'unknown') {
    return (
      <Alert severity="error" role="alert" sx={{ my: 2 }}>
        <AlertTitle>{problemTitle(problem)}</AlertTitle>
        {problem.message}
      </Alert>
    );
  }
  return (
    <Alert severity="error" role="alert" sx={{ my: 2 }} tabIndex={-1} id="exchange-error-summary">
      <AlertTitle>{problemTitle(problem)}</AlertTitle>
      <Typography>{correctionCopy(problem.code)}</Typography>
      {problem.corrections.length > 0 && (
        <List dense aria-label="Corrections needed">
          {problem.corrections.slice(0, 100).map((c, i) => {
            const target = fieldIds[c.field];
            const text = correctionLine(c);
            return (
              <ListItem key={`${c.field}-${i}`} sx={{ display: 'list-item', pl: 0 }}>
                {target ? <Link href={`#${target}`}>{text}</Link> : text}
              </ListItem>
            );
          })}
        </List>
      )}
      <Typography variant="caption" component="p">
        Reference code: {problem.code}
      </Typography>
    </Alert>
  );
}
