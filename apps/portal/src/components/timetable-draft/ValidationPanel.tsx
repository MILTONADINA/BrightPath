/**
 * Validation panel (FR-008, US-89.4): every finding the server reports is listed with
 * a written category and a jump-to-slot link. Colour is never the only indicator: each
 * row carries an icon and the category text. The panel only reads the report; it has
 * no effect on the draft or on the published timetable.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Typography from '@mui/material/Typography';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import type { TimetableValidationIssue } from '@/hooks/useTimetableDraft';
import { slotAnchorId } from './slot-format';
import { describeValidationIssue } from './validation-labels';

export type ValidationPanelStatus = 'not_validated' | 'needs_revalidation' | 'failed' | 'passed';

export interface ValidationPanelProps {
  status: ValidationPanelStatus;
  issues: readonly TimetableValidationIssue[];
  /** Slot numbers the editor currently shows; others get no link (not loaded here). */
  visibleSlotNos: ReadonlySet<number>;
  onJumpToSlot?: (slotNo: number) => void;
  /** Extra context, e.g. that the report predates unsaved edits. */
  note?: string | null;
}

function jumpTo(slotNo: number, onJump?: (slotNo: number) => void) {
  onJump?.(slotNo);
  const target = typeof document !== 'undefined' ? document.getElementById(slotAnchorId(slotNo)) : null;
  if (target) {
    target.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    target.focus({ preventScroll: true });
  }
}

const STATUS_COPY: Record<Exclude<ValidationPanelStatus, 'failed'>, { severity: 'info' | 'success' | 'warning'; text: string }> = {
  not_validated: {
    severity: 'info',
    text: 'This draft has not been validated yet. Save your slots, then validate.',
  },
  needs_revalidation: {
    severity: 'warning',
    text: 'The draft changed after its last validation. Validate again before publishing.',
  },
  passed: {
    severity: 'success',
    text: 'Validation passed: no clashes or errors were found.',
  },
};

export function ValidationPanel({ status, issues, visibleSlotNos, onJumpToSlot, note }: ValidationPanelProps) {
  const headingId = 'timetable-draft-validation-heading';
  return (
    <Box component="section" aria-labelledby={headingId} sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Typography id={headingId} component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
        Validation
      </Typography>
      {note && (
        <Typography variant="body2" color="text.secondary">
          {note}
        </Typography>
      )}
      {status !== 'failed' ? (
        <Alert severity={STATUS_COPY[status].severity} role="status">
          {STATUS_COPY[status].text}
        </Alert>
      ) : (
        <>
          <Alert severity="error" role="alert">
            {`${issues.length} problem${issues.length === 1 ? '' : 's'} found. The published timetable is unchanged. Fix each problem, save and validate again.`}
          </Alert>
          <List dense disablePadding aria-label="Validation problems" sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {issues.map((issue, index) => {
              const described = describeValidationIssue(issue);
              return (
                <ListItem
                  key={`${issue.type}-${issue.slot_no ?? 'x'}-${issue.other_slot_no ?? 'x'}-${issue.resource_kind ?? issue.kind ?? 'x'}-${index}`}
                  data-category={described.category}
                  sx={{
                    alignItems: 'flex-start',
                    gap: 1,
                    border: 1,
                    borderColor: 'error.main',
                    borderInlineStartWidth: 4,
                    borderRadius: 1,
                    px: 1.5,
                    py: 1,
                    flexWrap: 'wrap',
                  }}
                >
                  <ErrorOutlineIcon color="error" fontSize="small" aria-hidden sx={{ mt: 0.25 }} />
                  <Box sx={{ flex: 1, minWidth: 200 }}>
                    <Chip label={described.label} size="small" variant="outlined" sx={{ mb: 0.5, fontWeight: 600 }} />
                    <Typography variant="body2">{described.message}</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    {described.slotNos.map((slotNo) =>
                      visibleSlotNos.has(slotNo) ? (
                        <Button
                          key={slotNo}
                          size="small"
                          variant="text"
                          href={`#${slotAnchorId(slotNo)}`}
                          onClick={(event) => {
                            event.preventDefault();
                            jumpTo(slotNo, onJumpToSlot);
                          }}
                          sx={{ minHeight: 32 }}
                        >
                          {`Go to slot ${slotNo}`}
                        </Button>
                      ) : (
                        <Typography key={slotNo} variant="caption" color="text.secondary" sx={{ alignSelf: 'center' }}>
                          {`Slot ${slotNo} (not shown in this session)`}
                        </Typography>
                      ),
                    )}
                  </Box>
                </ListItem>
              );
            })}
          </List>
        </>
      )}
    </Box>
  );
}

export default ValidationPanel;
