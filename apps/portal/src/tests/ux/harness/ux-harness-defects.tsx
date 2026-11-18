/**
 * Feature 40 SC-003 seeded defects (TEST ONLY). Each scenario injects exactly
 * one defect class into an otherwise clean journey so the Playwright suite
 * can prove that its detector catches it (mutation run). Never imported by
 * product code.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import { useState } from 'react';

/** FOCUS_LOST: the dialog does not restore focus to its trigger. */
export function DefectFocusLost() {
  const [open, setOpen] = useState(false);
  return (
    <Box>
      <Button variant="contained" onClick={() => setOpen(true)} data-testid="ux-trigger" sx={{ minHeight: 48 }}>
        Open details
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} disableRestoreFocus transitionDuration={0} aria-labelledby="defect-focus-title">
        <DialogTitle id="defect-focus-title">Details</DialogTitle>
        <DialogContent>
          <Typography>Seeded defect: focus is not returned when this closes.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} sx={{ minHeight: 48 }}>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

/** CHART_ONLY: weekly attendance drawn as an SVG with no table or text equivalent. */
export function DefectChartOnly() {
  const bars = [92, 88, 95, 71];
  return (
    <Box>
      <Typography component="h2" variant="h6">
        Attendance by week
      </Typography>
      <svg role="img" aria-label="Attendance by week" width="240" height="120" data-testid="ux-chart-only">
        {bars.map((v, i) => (
          <rect key={i} x={10 + i * 55} y={120 - v} width="40" height={v} fill="currentColor" />
        ))}
      </svg>
    </Box>
  );
}

/** GESTURE_ONLY: archive by swipe with no button alternative. */
export function DefectGestureOnly() {
  return (
    <Box component="ul" sx={{ listStyle: 'none', p: 0 }}>
      <Box
        component="li"
        data-ux-gesture="swipe-to-archive"
        data-testid="ux-gesture-only"
        tabIndex={0}
        sx={{ p: 2, minHeight: 48, border: 1, borderColor: 'divider' }}
      >
        Message from the school office (swipe left to archive)
      </Box>
    </Box>
  );
}

/** UNDERSIZED_TARGET: a 20 x 20 px button with no recorded exception. */
export function DefectUndersizedTarget() {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <Typography component="span">Remove learner from list</Typography>
      <Box
        component="button"
        type="button"
        aria-label="Remove"
        data-testid="ux-undersized"
        sx={{ width: 20, height: 20, minWidth: 0, p: 0, border: 1, lineHeight: 1 }}
      >
        ×
      </Box>
    </Box>
  );
}

/** HOVER_ONLY: the row action is invisible until the pointer hovers the row. */
export function DefectHoverOnly() {
  return (
    <Box component="table" sx={{ borderCollapse: 'collapse', '& tr:hover .ux-hover-action': { opacity: 1 } }}>
      <caption>Learners</caption>
      <tbody>
        <Box component="tr" data-testid="ux-hover-row" sx={{ height: 56 }}>
          <th scope="row">Amina Yusuf</th>
          <td>
            <Box
              component="button"
              type="button"
              className="ux-hover-action"
              data-testid="ux-hover-only"
              sx={{ opacity: 0, minWidth: 48, minHeight: 48 }}
            >
              Edit
            </Box>
          </td>
        </Box>
      </tbody>
    </Box>
  );
}
