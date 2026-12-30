/**
 * US-86.2 notice issue / correction form with a per-channel preview. The
 * preview never renders an attendance percentage: when the wording carries
 * one, every channel shows a withheld placeholder and the server decides,
 * per channel policy, whether a signed-in channel may carry it.
 */
import { useState, type FormEvent } from 'react';
import {
  Box, Button, Checkbox, FormControlLabel, FormGroup, FormLabel, Stack, TextField, Typography,
} from '@mui/material';
import {
  caseworkApi,
  CASEWORK_NOTICE_AUDIENCES,
  CASEWORK_NOTICE_CHANNELS,
  type CaseworkNoticeAudience,
  type CaseworkNoticeChannel,
  type CaseworkNoticeView,
} from '@/lib/api/tertiary-attendance-casework-api';
import { CaseworkError } from './CaseworkStates';
import { isUuid, useCaseworkAction, useCaseworkIntent } from './CaseworkStates.helpers';
import { hasMessage, t } from './casework-messages';

const CHANNEL_LABEL: Record<CaseworkNoticeChannel, string> = { IN_APP: 'In-app', EMAIL: 'Email', SMS: 'SMS' };
const AUDIENCE_LABEL: Record<CaseworkNoticeAudience, string> = { LEARNER: 'Learner', GUARDIAN: 'Recorded guardian' };

interface Props {
  correctsId?: string | null;
  onIssued: (notice: CaseworkNoticeView) => void;
}

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

export function ChannelPreview({ channel, wordingKey, locale, sensitive }: {
  channel: CaseworkNoticeChannel; wordingKey: string; locale: string; sensitive: boolean;
}) {
  const known = hasMessage(`notice.wording.${wordingKey}`);
  return (
    <Box data-testid={`notice-preview-${channel}`} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1.5 }}>
      <Typography variant="subtitle2">{CHANNEL_LABEL[channel]}</Typography>
      <Typography variant="body2" color="text.secondary">
        {t('notice.preview.wording', { key: wordingKey || '-', locale: locale || '-' })}
      </Typography>
      {known && <Typography variant="body2" sx={{ mt: 0.5 }}>{t(`notice.wording.${wordingKey}`)}</Typography>}
      {sensitive && (
        <Typography variant="body2" sx={{ mt: 0.5, fontStyle: 'italic' }} data-testid={`notice-preview-withheld-${channel}`}>
          {t('notice.preview.withheld')}
        </Typography>
      )}
    </Box>
  );
}

export function NoticeIssueForm({ correctsId, onIssued }: Props) {
  const intent = useCaseworkIntent();
  const action = useCaseworkAction<CaseworkNoticeView>();
  const [learnerId, setLearnerId] = useState('');
  const [cohortId, setCohortId] = useState('');
  const [projectionVersion, setProjectionVersion] = useState('');
  const [policyRuleId, setPolicyRuleId] = useState('');
  const [wordingKey, setWordingKey] = useState('attendance_advisory');
  const [locale, setLocale] = useState('en');
  const [audiences, setAudiences] = useState<CaseworkNoticeAudience[]>(['LEARNER']);
  const [channels, setChannels] = useState<CaseworkNoticeChannel[]>(['IN_APP']);
  const [sensitive, setSensitive] = useState(false);

  const valid =
    isUuid(learnerId) && isUuid(cohortId) && isUuid(policyRuleId) && projectionVersion.trim() !== '' &&
    /^[a-z][a-z0-9_.-]{1,119}$/.test(wordingKey) && /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(locale) &&
    audiences.length > 0 && channels.length > 0;

  const edit = <T,>(setter: (v: T) => void) => (v: T) => { intent.renew(); setter(v); };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid || action.pending) return;
    const issued = await action.run(() =>
      caseworkApi.issueNotice(intent.current(), {
        learner_id: learnerId.trim(),
        cohort_id: cohortId.trim(),
        projection_version: projectionVersion.trim(),
        policy_rule_id: policyRuleId.trim(),
        wording_key: wordingKey,
        locale,
        audiences,
        channels,
        carries_sensitive_percentage: sensitive,
        ...(correctsId ? { corrects_id: correctsId } : {}),
      }),
    );
    if (issued) {
      intent.renew();
      onIssued(issued);
    }
  }

  return (
    <Box component="form" onSubmit={(e) => { void submit(e); }} noValidate aria-label={correctsId ? t('notice.correct') : t('notice.issue')}>
      <Stack spacing={1.5}>
        <TextField label="Learner reference" required value={learnerId} onChange={(e) => edit(setLearnerId)(e.target.value)} />
        <TextField label="Cohort reference" required value={cohortId} onChange={(e) => edit(setCohortId)(e.target.value)} />
        <TextField label="Projection version" required value={projectionVersion} onChange={(e) => edit(setProjectionVersion)(e.target.value)} />
        <TextField label="Approved notice policy version" required value={policyRuleId} onChange={(e) => edit(setPolicyRuleId)(e.target.value)} />
        <TextField label="Wording key" required value={wordingKey} onChange={(e) => edit(setWordingKey)(e.target.value)} />
        <TextField label="Language" required value={locale} onChange={(e) => edit(setLocale)(e.target.value)} />
        <Box component="fieldset" sx={{ border: 0, p: 0, m: 0 }}>
          <FormLabel component="legend">Recipients</FormLabel>
          <FormGroup row>
            {CASEWORK_NOTICE_AUDIENCES.map((a) => (
              <FormControlLabel key={a} label={AUDIENCE_LABEL[a]}
                control={<Checkbox checked={audiences.includes(a)} onChange={() => edit(setAudiences)(toggle(audiences, a))} />} />
            ))}
          </FormGroup>
        </Box>
        <Box component="fieldset" sx={{ border: 0, p: 0, m: 0 }}>
          <FormLabel component="legend">Channels</FormLabel>
          <FormGroup row>
            {CASEWORK_NOTICE_CHANNELS.map((c) => (
              <FormControlLabel key={c} label={CHANNEL_LABEL[c]}
                control={<Checkbox checked={channels.includes(c)} onChange={() => edit(setChannels)(toggle(channels, c))} />} />
            ))}
          </FormGroup>
        </Box>
        <FormControlLabel label="Wording includes an attendance figure"
          control={<Checkbox checked={sensitive} onChange={(e) => edit(setSensitive)(e.target.checked)} />} />
        <Typography variant="subtitle2" component="h4">{t('notice.preview.title')}</Typography>
        <Stack spacing={1}>
          {channels.map((c) => (
            <ChannelPreview key={c} channel={c} wordingKey={wordingKey} locale={locale} sensitive={sensitive} />
          ))}
        </Stack>
        {action.error && <CaseworkError error={action.error} />}
        <Box>
          <Button type="submit" variant="contained" disabled={!valid || action.pending} sx={{ minHeight: 48 }}>
            {correctsId ? t('notice.correct') : t('notice.issue')}
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}
