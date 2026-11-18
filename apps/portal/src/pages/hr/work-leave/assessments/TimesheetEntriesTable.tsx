/**
 * FR-010 / US-43.6: observations, disputes and leave overlap side by side for
 * one timesheet version. Every entry that needs review carries an explicit
 * "Reviewed" control; nothing is pre-ticked and nothing approves itself.
 */
import type { ReactElement } from 'react';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined';
import HelpOutline from '@mui/icons-material/HelpOutline';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import {
  entryNeedsReview,
  type WorkLeaveTimesheetEntry,
} from '@/lib/api/work-leave/timesheets';

interface StateView {
  label: string;
  color: 'default' | 'success' | 'warning' | 'error' | 'info';
  icon: ReactElement;
}

function observationView(entry: WorkLeaveTimesheetEntry): StateView {
  if (entry.entry_state === 'CORRECTED') {
    return { label: 'Corrected by a person', color: 'info', icon: <EditNoteOutlined aria-hidden /> };
  }
  if (entry.observation_ids.length === 0) {
    return { label: 'No observation', color: 'default', icon: <HelpOutline aria-hidden /> };
  }
  if (entry.entry_state === 'UNRESOLVED') {
    return { label: 'Time evidence unresolved', color: 'warning', icon: <HelpOutline aria-hidden /> };
  }
  return { label: 'Observed', color: 'success', icon: <CheckCircleOutline aria-hidden /> };
}

function minutesLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h} h ${String(m).padStart(2, '0')} min`;
}

interface TimesheetEntriesTableProps {
  entries: WorkLeaveTimesheetEntry[];
  reviewed: ReadonlySet<string>;
  onToggleReviewed: (entryId: string) => void;
  disabled?: boolean;
}

export default function TimesheetEntriesTable({
  entries,
  reviewed,
  onToggleReviewed,
  disabled,
}: TimesheetEntriesTableProps) {
  return (
    <TableContainer>
      <Table size="small" aria-label="Timesheet entries: observations, disputes and leave overlap">
        <TableHead>
          <TableRow>
            <TableCell scope="col">Date</TableCell>
            <TableCell scope="col">Observations</TableCell>
            <TableCell scope="col">Dispute</TableCell>
            <TableCell scope="col">Leave overlap</TableCell>
            <TableCell scope="col" align="right">Observed time</TableCell>
            <TableCell scope="col">Review</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {entries.map((entry, index) => {
            const obs = observationView(entry);
            const needsReview = entryNeedsReview(entry);
            const key = entry.id ?? `${entry.work_date}-${index}`;
            const checkboxId = `timesheet-review-${index}`;
            return (
              <TableRow key={key} data-entry-state={entry.entry_state}>
                <TableCell component="th" scope="row">{entry.work_date}</TableCell>
                <TableCell>
                  <Chip size="small" variant="outlined" color={obs.color} icon={obs.icon} label={obs.label} />
                  <Typography variant="caption" display="block" color="text.secondary">
                    {entry.observation_ids.length} original observation
                    {entry.observation_ids.length === 1 ? '' : 's'} kept
                  </Typography>
                </TableCell>
                <TableCell>
                  {entry.entry_state === 'DISPUTED' ? (
                    <Chip size="small" color="error" variant="outlined" icon={<ReportProblemOutlined aria-hidden />} label="Disputed" />
                  ) : (
                    <Typography variant="body2" color="text.secondary">None</Typography>
                  )}
                </TableCell>
                <TableCell>
                  {entry.entry_state === 'LEAVE_OVERLAP' ? (
                    <Chip size="small" color="warning" variant="outlined" icon={<EventBusyOutlined aria-hidden />} label="Leave overlaps observations" />
                  ) : entry.leave_request_id ? (
                    <Chip size="small" variant="outlined" icon={<EventBusyOutlined aria-hidden />} label="Approved leave" />
                  ) : (
                    <Typography variant="body2" color="text.secondary">None</Typography>
                  )}
                </TableCell>
                <TableCell align="right">{minutesLabel(entry.minutes)}</TableCell>
                <TableCell>
                  {!needsReview ? (
                    <Typography variant="body2" color="text.secondary">Not needed</Typography>
                  ) : entry.id ? (
                    <Checkbox
                        id={checkboxId}
                        checked={reviewed.has(entry.id)}
                        onChange={() => onToggleReviewed(entry.id as string)}
                        disabled={disabled}
                        sx={{ width: 48, height: 48 }}
                        slotProps={{ input: { 'aria-label': `Reviewed entry for ${entry.work_date}` } }}
                      />
                  ) : (
                    <Typography variant="body2" color="warning.main" data-testid="review-unavailable">
                      Needs review; cannot be confirmed here yet
                    </Typography>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
