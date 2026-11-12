/**
 * Feature 72 FR-001 / US-72.1: read-only video-provider approval view
 * (operator/admin). Shows each operation (schedule, join, record) with every
 * approval input as present or missing and the reason it is disabled.
 *
 * Calls the NestJS backend only (GET /integrations/video/profile); it never
 * calls a video provider and never holds a provider token. There is no
 * "enable" control: enablement is a signed release-profile act (ADR-007).
 */
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { backendApi } from '@/lib/api/backendApi';

export type VideoOperation = 'schedule' | 'join' | 'record';

export type VideoApprovalInput =
  | 'release_profile'
  | 'provider'
  | 'account'
  | 'country'
  | 'age'
  | 'privacy'
  | 'accessibility'
  | 'credential_custody'
  | 'webhook_reconciliation'
  | 'outage'
  | 'residency_retention'
  | 'cost_owner'
  | 'kill_switch';

export interface VideoOperationStatus {
  operation: VideoOperation;
  enabled: boolean;
  evidence_recorded: boolean;
  release_profile_listed: boolean;
  kill_switch_tripped: boolean;
  missing: VideoApprovalInput[];
  present: VideoApprovalInput[];
}

export interface VideoProviderProfileResponse {
  organization_id: string;
  operations: VideoOperationStatus[];
}

export const VIDEO_PROFILE_QUERY_KEY = ['integrations', 'video', 'profile'] as const;

const OPERATION_LABEL: Record<VideoOperation, string> = {
  schedule: 'Schedule a lesson',
  join: 'Join a lesson',
  record: 'Record a lesson',
};

export const INPUT_LABEL: Record<VideoApprovalInput, string> = {
  release_profile: 'Listed in the approved release profile',
  provider: 'Provider',
  account: 'Provider account',
  country: 'Country',
  age: 'Age policy',
  privacy: 'Privacy evidence',
  accessibility: 'Accessibility evidence',
  credential_custody: 'Credential custody',
  webhook_reconciliation: 'Authenticated callbacks and reconciliation',
  outage: 'Outage behaviour',
  residency_retention: 'Data residency and retention',
  cost_owner: 'Cost owner',
  kill_switch: 'Kill switch',
};

type ViewState = 'denied' | 'unavailable' | 'error';

/** Clients discriminate by error code, never by HTTP status alone. */
export function classifyProfileError(error: unknown): ViewState {
  const response = (error as { response?: { status?: number; data?: { code?: string } } })
    ?.response;
  const code = response?.data?.code;
  if (code === 'LMS.VIDEO.CAPABILITY_NOT_GRANTED' || code === 'AUTH.ROLE.INSUFFICIENT') {
    return 'denied';
  }
  if (
    code === 'RELEASE.OPERATION.DISABLED' ||
    code === 'RELEASE.AUTHORITY.UNAVAILABLE' ||
    code === 'RELEASE_AUTHORITY_UNAVAILABLE'
  ) {
    return 'unavailable';
  }
  return 'error';
}

function disabledReason(status: VideoOperationStatus): string {
  if (status.enabled) return 'Enabled';
  if (status.kill_switch_tripped) return 'Disabled: the kill switch is tripped.';
  if (!status.evidence_recorded) return 'Disabled: no approval evidence is recorded.';
  if (!status.release_profile_listed) {
    return 'Disabled: the approved release profile does not list this operation.';
  }
  return `Disabled: ${status.missing.length} required input(s) missing.`;
}

function OperationRow({ status }: { status: VideoOperationStatus }) {
  return (
    <TableRow data-testid={`video-operation-${status.operation}`}>
      <TableCell component="th" scope="row" sx={{ verticalAlign: 'top', minWidth: 160 }}>
        <Typography sx={{ fontWeight: 600 }}>{OPERATION_LABEL[status.operation]}</Typography>
        <Chip
          size="small"
          sx={{ mt: 1 }}
          color={status.enabled ? 'success' : 'default'}
          label={status.enabled ? 'Enabled' : 'Disabled'}
        />
      </TableCell>
      <TableCell sx={{ verticalAlign: 'top' }}>
        <Typography variant="body2" sx={{ mb: 1 }}>
          {disabledReason(status)}
        </Typography>
        <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 0.5 }}>
          {(Object.keys(INPUT_LABEL) as VideoApprovalInput[]).map((input) => {
            const missing = status.missing.includes(input);
            return (
              <Box
                component="li"
                key={input}
                sx={{ display: 'flex', gap: 1, alignItems: 'center', minHeight: 32 }}
              >
                <Chip
                  size="small"
                  variant="outlined"
                  color={missing ? 'warning' : 'success'}
                  label={missing ? 'Missing' : 'Present'}
                  sx={{ minWidth: 80 }}
                />
                <Typography variant="body2">{INPUT_LABEL[input]}</Typography>
              </Box>
            );
          })}
        </Box>
      </TableCell>
    </TableRow>
  );
}

export default function VideoProviderProfile() {
  const { data, error, isLoading, isError } = useQuery({
    queryKey: VIDEO_PROFILE_QUERY_KEY,
    queryFn: async () => {
      const { data: body } = await backendApi.get<VideoProviderProfileResponse>(
        '/integrations/video/profile',
      );
      return body;
    },
    retry: false,
  });

  const errorState = isError ? classifyProfileError(error) : null;
  const operations = data?.operations ?? [];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Typography component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>
          Video lessons: provider approval
        </Typography>
        <Typography sx={{ color: 'text.secondary' }}>
          Each video operation is approved on its own. An installed provider app or a provider
          name supplies none of this evidence. Video is online-only; every lesson keeps a text or
          transcript alternative.
        </Typography>
      </Box>

      <Box aria-live="polite">
        {isLoading && (
          <Box data-testid="video-profile-loading" aria-busy="true">
            <Skeleton variant="rectangular" height={56} sx={{ mb: 1 }} />
            <Skeleton variant="rectangular" height={56} sx={{ mb: 1 }} />
            <Skeleton variant="rectangular" height={56} />
          </Box>
        )}

        {errorState === 'denied' && (
          <Alert severity="info" data-testid="video-profile-denied">
            This view is not available to you.
          </Alert>
        )}
        {errorState === 'unavailable' && (
          <Alert severity="info" data-testid="video-profile-unavailable">
            Video lessons are not available in this release.
          </Alert>
        )}
        {errorState === 'error' && (
          <Alert severity="error" data-testid="video-profile-error">
            We could not load the approval status. Check your connection and try again.
          </Alert>
        )}

        {!isLoading && !isError && operations.length === 0 && (
          <Alert severity="info" data-testid="video-profile-empty">
            No video operations are configured.
          </Alert>
        )}
      </Box>

      {operations.length > 0 && (
        <TableContainer component={Paper} variant="outlined">
          <Table aria-label="Video operation approval status">
            <TableHead>
              <TableRow>
                <TableCell>Operation</TableCell>
                <TableCell>Required evidence</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {operations.map((status) => (
                <OperationRow key={status.operation} status={status} />
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}
