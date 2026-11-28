// Current event inventory panel (FR-007): purpose, denominator, nonresponse
// semantics, retention and the kill switch.
//
// The programme report returns only the current inventory id. Its terms are
// shown when this session holds the server's own approval response for that
// same id; otherwise they are stated as not available (never guessed). There
// is no portal capability read for feature 45, so actions are offered and the
// server decides; a capability or disabled-operation denial disables them.

import { Box, Button, Card, CardContent, Stack, Typography } from '@mui/material';
import type { EventInventory } from '@/lib/api/alumni-programme-report';
import { formatDate, TARGET_SX } from '../mentorship/mentorship-ui.helpers';
import { MEASURE_LABEL } from './programme-report-ui.helpers';

export interface InventoryPanelProps {
  inventoryId: string | null;
  /** Approval response held in memory for this session only (never stored). */
  details: EventInventory | null;
  actionsDenied: boolean;
  online: boolean;
  onApprove: () => void;
  onKill: () => void;
}

const NOT_AVAILABLE = 'Not returned by the report. Open the approved inventory record to review it.';

function Term({ label, value, testId }: { label: string; value: string | null; testId: string }) {
  return (
    <>
      <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>
        {label}
      </Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0, whiteSpace: 'pre-wrap' }} data-testid={testId}>
        {value && value.trim() ? value : 'Not stated'}
      </Typography>
    </>
  );
}

export default function InventoryPanel({ inventoryId, details, actionsDenied, online, onApprove, onKill }: InventoryPanelProps) {
  const held = details && inventoryId && details.id === inventoryId && !details.kill_switch ? details : null;
  const disabled = actionsDenied || !online;
  return (
    <Card variant="outlined" component="section" aria-labelledby="inventory-panel-title" data-testid="inventory-panel">
      <CardContent>
        <Typography id="inventory-panel-title" component="h2" variant="h6">
          Event inventory
        </Typography>
        {!inventoryId ? (
          <Typography variant="body2" sx={{ mt: 1 }} data-testid="inventory-none">
            No approved event inventory is current. No measure is collected until a separately
            approved inventory states its purpose, denominator, nonresponse semantics and retention.
          </Typography>
        ) : (
          <Stack spacing={1} sx={{ mt: 1 }}>
            <Typography variant="body2" data-testid="inventory-current">
              A current approved inventory is in force (reference {inventoryId}).
            </Typography>
            {held ? (
              <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 2, rowGap: 0.5 }}>
                <Term label="Purpose" value={held.purpose} testId="inventory-purpose" />
                <Term
                  label="Measures covered"
                  value={held.measure_kinds.map((k) => MEASURE_LABEL[k]).join(', ') || null}
                  testId="inventory-kinds"
                />
                <Term label="Denominator" value={held.denominator_rule} testId="inventory-denominator" />
                <Term label="Nonresponse semantics" value={held.nonresponse_rule} testId="inventory-nonresponse" />
                <Term label="Retention" value={held.retention_rule} testId="inventory-retention" />
                <Term
                  label="Effective"
                  value={`${formatDate(held.effective_from)} to ${held.effective_to ? formatDate(held.effective_to) : 'no end date'}`}
                  testId="inventory-window"
                />
              </Box>
            ) : (
              <Typography variant="body2" sx={{ color: 'text.secondary' }} data-testid="inventory-terms-unavailable">
                Purpose, denominator, nonresponse semantics and retention: {NOT_AVAILABLE}
              </Typography>
            )}
          </Stack>
        )}
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 2 }}>
          {!inventoryId && (
            <Button variant="contained" onClick={onApprove} disabled={disabled} sx={TARGET_SX}>
              Approve an inventory
            </Button>
          )}
          {inventoryId && (
            <Button variant="outlined" color="error" onClick={onKill} disabled={disabled} sx={TARGET_SX}>
              Stop collection (kill switch)
            </Button>
          )}
        </Stack>
        {actionsDenied && (
          <Typography variant="body2" sx={{ mt: 1 }} role="status" data-testid="inventory-actions-denied">
            You do not have permission to approve or stop event inventories.
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}
