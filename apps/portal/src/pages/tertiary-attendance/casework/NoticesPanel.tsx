/**
 * US-86.2 advisory notices (staff). Notice state and delivery state are shown
 * separately; a notice is never an academic decision. Withdrawal requires a
 * reason; a correction is an attributable new notice linked by corrects_id.
 */
import { useState, type FormEvent } from 'react';
import { Box, Button, Stack, TextField, Typography } from '@mui/material';
import { caseworkApi, type CaseworkNoticeView } from '@/lib/api/tertiary-attendance-casework-api';
import {
  CaseworkEmpty,
  CaseworkError,
  LiveRegion,
  PanelSection,
  StatusLabel,
  type StatusTone,
} from './CaseworkStates';
import { isUuid, useCaseworkAction, useCaseworkIntent } from './CaseworkStates.helpers';
import { NoticeDeliveries } from './NoticeDeliveries';
import { NoticeIssueForm } from './NoticeIssueForm';
import { t } from './casework-messages';

const NOTICE_TONE: Record<string, StatusTone> = { ISSUED: 'ok', WITHDRAWN: 'info', CORRECTED: 'info' };
const NOTICE_LABEL: Record<string, string> = { ISSUED: 'Issued', WITHDRAWN: 'Withdrawn', CORRECTED: 'Corrected' };

function WithdrawForm({ noticeId, onDone }: { noticeId: string; onDone: (n: CaseworkNoticeView) => void }) {
  const intent = useCaseworkIntent();
  const action = useCaseworkAction<CaseworkNoticeView>();
  const [reason, setReason] = useState('');
  const [confirm, setConfirm] = useState('');
  const valid = reason.trim().length > 0 && reason.length <= 1000 && confirm.trim().toUpperCase() === 'WITHDRAW';

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid || action.pending) return;
    const result = await action.run(() => caseworkApi.withdrawNotice(intent.current(), noticeId, reason.trim()));
    if (result) {
      intent.renew();
      onDone(result);
    }
  }

  return (
    <Box component="form" onSubmit={(e) => { void submit(e); }} noValidate aria-label={t('notice.withdraw')}>
      <Stack spacing={1.5}>
        <Typography variant="body2">
          Withdrawing stops any delivery that has not been sent yet. Sent messages are not recalled.
        </Typography>
        <TextField label="Reason for withdrawal" required multiline minRows={2} value={reason}
          inputProps={{ maxLength: 1000 }}
          onChange={(e) => { intent.renew(); setReason(e.target.value); }} />
        <TextField label='Type WITHDRAW to confirm' required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        {action.error && <CaseworkError error={action.error} />}
        <Box>
          <Button type="submit" color="warning" variant="contained" disabled={!valid || action.pending} sx={{ minHeight: 48 }}>
            {t('notice.withdraw')}
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}

export interface NoticesPanelProps {
  /** Optional notice to open on mount (deliveries are read on open). */
  initialNoticeId?: string;
}

export function NoticesPanel({ initialNoticeId }: NoticesPanelProps = {}) {
  const [lookup, setLookup] = useState(initialNoticeId ?? '');
  const [openId, setOpenId] = useState<string | null>(initialNoticeId && isUuid(initialNoticeId) ? initialNoticeId : null);
  const [notice, setNotice] = useState<CaseworkNoticeView | null>(null);
  const [mode, setMode] = useState<'none' | 'issue' | 'correct' | 'withdraw'>('none');

  function openNotice(e: FormEvent) {
    e.preventDefault();
    if (!isUuid(lookup)) return;
    setNotice(null);
    setMode('none');
    setOpenId(lookup.trim());
  }

  function onIssued(n: CaseworkNoticeView) {
    setNotice(n);
    setOpenId(n.id);
    setLookup(n.id);
    setMode('none');
  }

  return (
    <Stack spacing={2} data-testid="notices-panel">
      <Typography variant="h2" sx={{ fontSize: '1.4rem', fontWeight: 600 }}>{t('notice.title')}</Typography>
      <Typography variant="body2" color="text.secondary">{t('notice.not_decision')}</Typography>

      <Box component="form" onSubmit={openNotice} aria-label={t('notice.lookup')}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <TextField label="Notice reference" value={lookup} onChange={(e) => setLookup(e.target.value)}
            error={lookup !== '' && !isUuid(lookup)} helperText={lookup !== '' && !isUuid(lookup) ? 'Enter a full notice reference.' : ' '}
            sx={{ flex: 1 }} />
          <Button type="submit" variant="outlined" disabled={!isUuid(lookup)} sx={{ minHeight: 48, alignSelf: 'flex-start' }}>
            {t('notice.lookup')}
          </Button>
          <Button variant="contained" onClick={() => setMode('issue')} sx={{ minHeight: 48, alignSelf: 'flex-start' }}>
            {t('notice.issue')}
          </Button>
        </Stack>
      </Box>

      {mode === 'issue' && (
        <PanelSection title={t('notice.issue')}>
          <NoticeIssueForm onIssued={onIssued} />
        </PanelSection>
      )}

      {!openId && mode !== 'issue' && <CaseworkEmpty message={t('notice.empty')} />}

      {openId && (
        <PanelSection title={`Notice ${openId}`}>
          <LiveRegion>
            {notice ? (
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap data-testid="notice-state">
                <StatusLabel tone={NOTICE_TONE[notice.state] ?? 'info'}
                  label={t('notice.state', { state: NOTICE_LABEL[notice.state] ?? notice.state })} />
                <Typography variant="body2" sx={{ alignSelf: 'center' }}>
                  {t('notice.preview.wording', { key: notice.wording_key, locale: notice.locale })}
                </Typography>
                {notice.corrects_id && (
                  <Typography variant="body2" sx={{ alignSelf: 'center' }}>Corrects notice {notice.corrects_id}</Typography>
                )}
              </Stack>
            ) : null}
          </LiveRegion>
          <Typography variant="subtitle2" component="h4">Delivery by channel</Typography>
          <NoticeDeliveries key={`${openId}:${notice?.state ?? ''}`} noticeId={openId} initial={notice?.id === openId ? notice.deliveries : undefined} />
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" onClick={() => setMode('correct')} sx={{ minHeight: 48 }}>{t('notice.correct')}</Button>
            <Button variant="outlined" color="warning" onClick={() => setMode('withdraw')}
              disabled={notice?.state === 'WITHDRAWN'} sx={{ minHeight: 48 }}>
              {t('notice.withdraw')}
            </Button>
          </Stack>
          {mode === 'withdraw' && <WithdrawForm noticeId={openId} onDone={(n) => { setNotice(n); setMode('none'); }} />}
          {mode === 'correct' && <NoticeIssueForm correctsId={openId} onIssued={onIssued} />}
        </PanelSection>
      )}
    </Stack>
  );
}
