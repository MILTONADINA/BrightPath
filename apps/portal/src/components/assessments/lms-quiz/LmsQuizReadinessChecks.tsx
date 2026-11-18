import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Typography from '@mui/material/Typography';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import HighlightOffIcon from '@mui/icons-material/HighlightOff';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import {
  LMS_CHECK_LABELS,
  LMS_CHECK_STATE_TEXT,
  LMS_QUIZ_COPY,
  LMS_READINESS_CLASSES,
  reasonText,
  type LmsCheckState,
  type LmsPublishReason,
  type LmsQuizReadiness,
} from './lmsQuizTypes';

/**
 * Feature 70 US-70.1: each readiness check (accessibility, policy, window, authority, cohort)
 * as pass / fail / not checked, with the exact server reason. State is carried by an icon AND
 * text, never by colour alone.
 */

function StateIcon({ state }: { state: LmsCheckState }) {
  const sx = { fontSize: 20, flexShrink: 0 };
  if (state === 'pass') return <CheckCircleOutlineIcon aria-hidden sx={{ ...sx, color: 'success.main' }} />;
  if (state === 'fail') return <HighlightOffIcon aria-hidden sx={{ ...sx, color: 'error.main' }} />;
  return <HelpOutlineIcon aria-hidden sx={{ ...sx, color: 'text.secondary' }} />;
}

function ReasonList({ reasons }: { reasons: LmsPublishReason[] }) {
  if (reasons.length === 0) return null;
  return (
    <Box component="ul" sx={{ m: 0, mt: 0.5, paddingInlineStart: 3 }}>
      {reasons.map((r, i) => (
        <Typography component="li" variant="body2" key={`${r.class}-${r.detail}-${r.ref ?? ''}-${i}`}>
          {reasonText(r)}{' '}
          <Box component="span" sx={{ color: 'text.secondary' }}>
            (code: <bdi>{r.detail}</bdi>
            {r.ref ? <>, reference: <bdi>{r.ref}</bdi></> : null})
          </Box>
        </Typography>
      ))}
    </Box>
  );
}

export interface LmsQuizReadinessChecksProps {
  readiness: LmsQuizReadiness;
}

export default function LmsQuizReadinessChecks({ readiness }: LmsQuizReadinessChecksProps) {
  return (
    <Box component="section" aria-labelledby="lms-quiz-readiness-title">
      <Typography id="lms-quiz-readiness-title" variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
        {LMS_QUIZ_COPY.readinessTitle}
      </Typography>
      <List dense disablePadding>
        {LMS_READINESS_CLASSES.map((c) => {
          const check = readiness.checks[c];
          return (
            <ListItem key={c} disableGutters sx={{ alignItems: 'flex-start', minHeight: 48 }} data-check={c}>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', pt: 0.5 }}>
                <StateIcon state={check.state} />
                <Box>
                  <Typography variant="body2">
                    <Box component="span" sx={{ fontWeight: 600 }}>{LMS_CHECK_LABELS[c]}</Box>
                    {': '}
                    {LMS_CHECK_STATE_TEXT[check.state]}
                  </Typography>
                  <ReasonList reasons={check.reasons} />
                </Box>
              </Box>
            </ListItem>
          );
        })}
        {readiness.extraReasons.length > 0 && (
          <ListItem disableGutters sx={{ alignItems: 'flex-start', minHeight: 48 }} data-check="other">
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', pt: 0.5 }}>
              <StateIcon state="fail" />
              <Box>
                <Typography variant="body2">
                  <Box component="span" sx={{ fontWeight: 600 }}>Other checks</Box>
                  {': '}
                  {LMS_CHECK_STATE_TEXT.fail}
                </Typography>
                <ReasonList reasons={readiness.extraReasons} />
              </Box>
            </Box>
          </ListItem>
        )}
      </List>
    </Box>
  );
}
