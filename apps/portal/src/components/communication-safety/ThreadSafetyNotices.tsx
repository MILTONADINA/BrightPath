/**
 * features/feature-09 US-09.1 Screen Requirements. Thread states for blocked
 * and retracted messages, and the per-message safety actions (report, block).
 * Actions the caller may not use are absent, not disabled.
 */

import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Typography from '@mui/material/Typography';
import BlockIcon from '@mui/icons-material/Block';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import type { UserBlock } from '@/lib/api/comm-safety';
import { BlockUserDialog } from './BlockUserDialog';
import { ReportMessageDialog } from './ReportMessageDialog';
import { useCommCapabilities, useOnline } from './hooks';
import { TOUCH_TARGET } from './SafetyStates';

export const BLOCKED_COPY = 'You can no longer message this person.';
export const RETRACTED_COPY = 'This message was removed by its sender.';

/** Shown in place of the composer once the caller blocked the other person. */
export function BlockedNotice() {
  return (
    <Alert severity="info" role="status" aria-live="polite" icon={<BlockIcon aria-hidden="true" />}>
      {BLOCKED_COPY}
    </Alert>
  );
}

/** Shown in place of a retracted message body; held evidence is never shown. */
export function RetractedMessage() {
  return (
    <Typography variant="body2" sx={{ fontStyle: 'italic', color: 'text.secondary' }}>
      {RETRACTED_COPY}
    </Typography>
  );
}

/** True when the backend marks the message as retracted by its sender. */
export function isRetracted(message: unknown): boolean {
  if (typeof message !== 'object' || message === null) return false;
  const m = message as { state?: unknown; retracted_at?: unknown; is_retracted?: unknown };
  return m.state === 'retracted' || m.is_retracted === true || typeof m.retracted_at === 'string';
}

export interface MessageSafetyActionsProps {
  conversationId: string;
  messageId: string;
  senderId: string;
  onBlocked: (block: UserBlock) => void;
}

/**
 * Report and block for a message the caller received. Each action renders
 * only with its capability; with neither, nothing renders.
 */
export function MessageSafetyActions({
  conversationId,
  messageId,
  senderId,
  onBlocked,
}: MessageSafetyActionsProps) {
  const caps = useCommCapabilities();
  const online = useOnline();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [dialog, setDialog] = useState<'report' | 'block' | null>(null);
  const canReport = caps.has('communication.report');
  const canBlock = caps.has('communication.block');
  if (!canReport && !canBlock) return null;

  const menuId = `msg-actions-${messageId}`;
  return (
    <Box sx={{ display: 'inline-flex' }}>
      <IconButton
        aria-label="Message safety actions"
        aria-haspopup="menu"
        aria-controls={anchor ? menuId : undefined}
        aria-expanded={anchor ? 'true' : undefined}
        onClick={(e) => setAnchor(e.currentTarget)}
        sx={TOUCH_TARGET}
        size="small"
      >
        <MoreVertIcon fontSize="small" />
      </IconButton>
      <Menu id={menuId} anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        {canReport && (
          <MenuItem
            sx={TOUCH_TARGET}
            disabled={!online}
            onClick={() => {
              setAnchor(null);
              setDialog('report');
            }}
          >
            Report message
          </MenuItem>
        )}
        {canBlock && (
          <MenuItem
            sx={TOUCH_TARGET}
            disabled={!online}
            onClick={() => {
              setAnchor(null);
              setDialog('block');
            }}
          >
            Block sender
          </MenuItem>
        )}
      </Menu>
      {canReport && (
        <ReportMessageDialog
          open={dialog === 'report'}
          onClose={() => setDialog(null)}
          conversationId={conversationId}
          messageId={messageId}
        />
      )}
      {canBlock && (
        <BlockUserDialog
          open={dialog === 'block'}
          onClose={() => setDialog(null)}
          blockeeId={senderId}
          onBlocked={onBlocked}
        />
      )}
    </Box>
  );
}
