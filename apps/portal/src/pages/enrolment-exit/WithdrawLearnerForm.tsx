/**
 * Withdraw-learner form fields (US-14.5): a keyboard-operable school civil date
 * labelled with the school time zone, the reason code (VOLUNTARY only), an
 * optional minimal reason text, the memberships that will close and the
 * notice that fees, grades and records are kept.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import {
  REASON_TEXT_MAX,
  WITHDRAW_REASON_CODES,
  type WithdrawReasonCode,
} from '@/lib/api/enrolment-exit';
import { REASON_CODE_LABEL, WILL_CLOSE, WITHDRAW_COPY as COPY } from './withdraw-copy';

export interface WithdrawFormValues {
  effectiveDate: string;
  reasonCode: WithdrawReasonCode;
  reasonText: string;
}

export interface WithdrawLearnerFormProps {
  values: WithdrawFormValues;
  schoolTimeZone: string;
  maxDate: string;
  dateError: boolean;
  disabled: boolean;
  onChange: (values: WithdrawFormValues) => void;
  onSubmit: () => void;
}

export function WithdrawLearnerForm({
  values,
  schoolTimeZone,
  maxDate,
  dateError,
  disabled,
  onChange,
  onSubmit,
}: WithdrawLearnerFormProps) {
  const reasonTooLong = values.reasonText.length > REASON_TEXT_MAX;
  const canSubmit = !disabled && !dateError && !reasonTooLong && values.effectiveDate !== '';

  return (
    <Box
      component="form"
      noValidate
      aria-labelledby="withdraw-learner-title"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSubmit) onSubmit();
      }}
      sx={{ display: 'grid', gap: 2, maxWidth: 560 }}
    >
      <TextField
        id="withdraw-effective-date"
        type="date"
        label={COPY.effectiveDateLabel(schoolTimeZone)}
        value={values.effectiveDate}
        onChange={(event) => onChange({ ...values, effectiveDate: event.target.value })}
        error={dateError}
        helperText={dateError ? COPY.effectiveDateInvalid : COPY.effectiveDateHelp}
        disabled={disabled}
        required
        slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: maxDate } }}
      />

      <TextField
        id="withdraw-reason-code"
        select
        label={COPY.reasonCodeLabel}
        value={values.reasonCode}
        onChange={(event) => onChange({ ...values, reasonCode: event.target.value as WithdrawReasonCode })}
        disabled={disabled}
        required
      >
        {WITHDRAW_REASON_CODES.map((code) => (
          <MenuItem key={code} value={code}>
            {REASON_CODE_LABEL[code]}
          </MenuItem>
        ))}
      </TextField>

      <TextField
        id="withdraw-reason-text"
        label={COPY.reasonTextLabel}
        value={values.reasonText}
        onChange={(event) => onChange({ ...values, reasonText: event.target.value })}
        helperText={reasonTooLong ? COPY.reasonTextTooLong(REASON_TEXT_MAX) : COPY.reasonTextHelp}
        error={reasonTooLong}
        disabled={disabled}
        multiline
        minRows={2}
      />

      <Box>
        <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 600 }}>
          {COPY.willCloseHeading}
        </Typography>
        <List dense aria-label={COPY.willCloseHeading}>
          {WILL_CLOSE.map((line) => (
            <ListItem key={line}>
              <ListItemText primary={line} />
            </ListItem>
          ))}
        </List>
      </Box>

      <Alert severity="info" icon={<InfoOutlinedIcon fontSize="inherit" />}>
        {COPY.keptNotice}
      </Alert>

      <Box>
        <Button type="submit" variant="contained" disabled={!canSubmit} sx={{ minHeight: 48 }}>
          {COPY.submit}
        </Button>
      </Box>
    </Box>
  );
}
