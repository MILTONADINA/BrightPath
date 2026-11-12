import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import ListItem from '@mui/material/ListItem';
import Typography from '@mui/material/Typography';
import {
  MESSAGES,
  STATUS_CHIP,
  canConnect,
  canDisconnect,
  displayStatus,
  providerName,
  type IntegrationProjection,
} from './integration-status';

/**
 * One integration in the settings list. A candidate renders its status and
 * the plain-language explanation only: no connect or enable control (FR-019).
 */
export function IntegrationListItem(props: {
  row: IntegrationProjection;
  online: boolean;
  onConnect: (row: IntegrationProjection, trigger: HTMLElement) => void;
  onDisconnect: (row: IntegrationProjection, trigger: HTMLElement) => void;
}) {
  const { row, online, onConnect, onDisconnect } = props;
  const status = displayStatus(row);
  const chip = STATUS_CHIP[status];
  const name = providerName(row.provider);
  const headingId = `integration-${row.id}-name`;

  return (
    <ListItem
      divider
      aria-labelledby={headingId}
      sx={{
        display: 'flex',
        flexDirection: { xs: 'column', sm: 'row' },
        alignItems: { xs: 'flex-start', sm: 'center' },
        gap: 2,
        py: 2,
      }}
    >
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography id={headingId} variant="subtitle1" component="h3">
          {name}
        </Typography>
        {status === 'CANDIDATE' && (
          <Typography variant="body2" color="text.secondary">
            {MESSAGES.candidateBody}
          </Typography>
        )}
        {status === 'DISABLED' && (
          <Typography variant="body2" color="text.secondary">
            {MESSAGES.disabledBody}
          </Typography>
        )}
        {row.last_synced_at && status !== 'CANDIDATE' && (
          <Typography variant="body2" color="text.secondary">
            {MESSAGES.lastSynced}: {new Date(row.last_synced_at).toLocaleString()}
          </Typography>
        )}
      </Box>
      <Chip
        label={chip.label}
        color={chip.color}
        variant="outlined"
        aria-label={`Status: ${chip.label}`}
      />
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        {canConnect(row) && (
          <Button
            variant="contained"
            disabled={!online}
            onClick={(e) => onConnect(row, e.currentTarget)}
            sx={{ minHeight: 48 }}
            aria-label={`${status === 'NEEDS_REAUTH' ? MESSAGES.reconnect : MESSAGES.connect} ${name}`}
          >
            {status === 'NEEDS_REAUTH' ? MESSAGES.reconnect : MESSAGES.connect}
          </Button>
        )}
        {canDisconnect(row) && (
          <Button
            variant="outlined"
            color="error"
            disabled={!online}
            onClick={(e) => onDisconnect(row, e.currentTarget)}
            sx={{ minHeight: 48 }}
            aria-label={`${MESSAGES.disconnect} ${name}`}
          >
            {MESSAGES.disconnect}
          </Button>
        )}
      </Box>
    </ListItem>
  );
}
