import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import BlockIcon from '@mui/icons-material/Block';
import ForwardToInboxIcon from '@mui/icons-material/ForwardToInbox';
import { INVITATION_ACTION_COPY, type InvitationActionMode } from './invitation-actions-model';

export interface InvitationRowActionsProps {
  displayName: string;
  disabled?: boolean;
  onAction: (mode: InvitationActionMode) => void;
}

/**
 * Row actions Revoke and Re-issue (re-issue = revoke then a new invitation).
 * Rendered only for actors with the capability and only for pending rows; the
 * server still decides every call.
 */
export function InvitationRowActions({ displayName, disabled, onAction }: InvitationRowActionsProps) {
  const revokeLabel = INVITATION_ACTION_COPY.revoke.button(displayName);
  const reissueLabel = INVITATION_ACTION_COPY.reissue.button(displayName);
  return (
    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5 }}>
      <Tooltip title={INVITATION_ACTION_COPY.reissue.title}>
        <span>
          <IconButton
            size="small"
            aria-label={reissueLabel}
            disabled={disabled}
            onClick={() => onAction('reissue')}
          >
            <ForwardToInboxIcon fontSize="small" aria-hidden="true" />
          </IconButton>
        </span>
      </Tooltip>
      <Tooltip title={INVITATION_ACTION_COPY.revoke.title}>
        <span>
          <IconButton
            size="small"
            color="error"
            aria-label={revokeLabel}
            disabled={disabled}
            onClick={() => onAction('revoke')}
          >
            <BlockIcon fontSize="small" aria-hidden="true" />
          </IconButton>
        </span>
      </Tooltip>
    </Box>
  );
}
