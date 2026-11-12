/**
 * Result of a withdrawal (US-14.5): the memberships the server closed and the
 * history classes it kept, exactly as GET /enrollments/:id/exit reports them.
 * Dates are school civil days; nothing here is inferred on the client.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import InventoryOutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import LockClockOutlinedIcon from '@mui/icons-material/LockClockOutlined';
import type { EnrolmentExitView } from '@/lib/api/enrolment-exit';
import { WITHDRAW_COPY as COPY, membershipLabel, reasonCodeLabel, retainedLabel } from './withdraw-copy';
import { schoolDayLabel } from './withdraw-effective';

export interface EnrolmentExitResultProps {
  exit: EnrolmentExitView;
  schoolTimeZone: string | null;
}

export function EnrolmentExitResult({ exit, schoolTimeZone }: EnrolmentExitResultProps) {
  return (
    <Box component="section" aria-labelledby="enrolment-exit-result-title" sx={{ display: 'grid', gap: 2 }}>
      <Alert
        severity="success"
        icon={<CheckCircleOutlineIcon fontSize="inherit" />}
        role="status"
      >
        <Typography id="enrolment-exit-result-title" component="h2" variant="subtitle1" sx={{ fontWeight: 600 }}>
          {COPY.resultTitle}
        </Typography>
        <Typography variant="body2">{COPY.resultEffective(schoolDayLabel(exit.effective_at, schoolTimeZone))}</Typography>
        <Typography variant="body2">{COPY.resultReason(reasonCodeLabel(exit.reason_code))}</Typography>
      </Alert>

      <Box>
        <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
          {COPY.resultClosedHeading}
        </Typography>
        {exit.closed_memberships.length === 0 ? (
          <Typography variant="body2">{COPY.resultNoneClosed}</Typography>
        ) : (
          <List dense aria-label={COPY.resultClosedHeading}>
            {exit.closed_memberships.map((membership) => (
              <ListItem key={`${membership.membership_kind}:${membership.membership_id}`}>
                <ListItemIcon sx={{ minWidth: 36 }}>
                  <LockClockOutlinedIcon fontSize="small" aria-hidden />
                </ListItemIcon>
                <ListItemText
                  primary={membershipLabel(membership.membership_kind)}
                  secondary={COPY.resultEndedOn(schoolDayLabel(membership.ended_at, schoolTimeZone))}
                />
              </ListItem>
            ))}
          </List>
        )}
      </Box>

      <Box>
        <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
          {COPY.resultRetainedHeading}
        </Typography>
        <List dense aria-label={COPY.resultRetainedHeading}>
          {exit.retained_history.map((kind) => (
            <ListItem key={kind}>
              <ListItemIcon sx={{ minWidth: 36 }}>
                <InventoryOutlinedIcon fontSize="small" aria-hidden />
              </ListItemIcon>
              <ListItemText primary={retainedLabel(kind)} />
            </ListItem>
          ))}
        </List>
      </Box>
    </Box>
  );
}
