/**
 * US-86.7 academic exceptions plus the feature 86 appeal path (staff).
 * There is no list or read endpoint for exceptions or appeals yet, so the
 * panel shows the record returned by the last request or decision.
 */
import { useState } from 'react';
import { Button, Stack, Typography } from '@mui/material';
import type { CaseworkAppealView, CaseworkExceptionView } from '@/lib/api/tertiary-attendance-casework-api';
import { CaseworkEmpty, LiveRegion, PanelSection } from './CaseworkStates';
import { DecideExceptionForm, ExceptionSummary, RequestExceptionForm } from './ExceptionForms';
import { AppealSummary, DecideAppealForm, FileAppealForm } from './AppealForms';
import { t } from './casework-messages';

type Mode = 'none' | 'request' | 'decide' | 'file_appeal' | 'decide_appeal';

export function ExceptionsAppealsPanel() {
  const [mode, setMode] = useState<Mode>('none');
  const [exception, setException] = useState<CaseworkExceptionView | null>(null);
  const [appeal, setAppeal] = useState<CaseworkAppealView | null>(null);

  const actions: { mode: Mode; label: string }[] = [
    { mode: 'request', label: t('exception.request') },
    { mode: 'decide', label: t('exception.decide') },
    { mode: 'file_appeal', label: t('appeal.file') },
    { mode: 'decide_appeal', label: t('appeal.decide') },
  ];

  return (
    <Stack spacing={2} data-testid="exceptions-appeals-panel">
      <Typography variant="h2" sx={{ fontSize: '1.4rem', fontWeight: 600 }}>{t('exception.title')}</Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} role="group" aria-label="Exception and appeal actions">
        {actions.map((a) => (
          <Button key={a.mode} variant={mode === a.mode ? 'contained' : 'outlined'} aria-pressed={mode === a.mode}
            onClick={() => setMode(a.mode)} sx={{ minHeight: 48 }}>
            {a.label}
          </Button>
        ))}
      </Stack>

      {mode === 'request' && (
        <PanelSection title={t('exception.request')}>
          <RequestExceptionForm onDone={(e) => { setException(e); setMode('none'); }} />
        </PanelSection>
      )}
      {mode === 'decide' && (
        <PanelSection title={t('exception.decide')}>
          <DecideExceptionForm key={exception?.id ?? 'new'} exceptionId={exception?.state === 'REQUESTED' ? exception.id : undefined}
            onDone={(e) => { setException(e); setMode('none'); }} />
        </PanelSection>
      )}
      {mode === 'file_appeal' && (
        <PanelSection title={t('appeal.file')}>
          <FileAppealForm onDone={(a) => { setAppeal(a); setMode('none'); }} />
        </PanelSection>
      )}
      {mode === 'decide_appeal' && (
        <PanelSection title={t('appeal.decide')}>
          <DecideAppealForm key={appeal?.id ?? 'new'} appeal={appeal} onDone={(a) => { setAppeal(a); setMode('none'); }} />
        </PanelSection>
      )}

      <LiveRegion>
        {!exception && !appeal && mode === 'none' && <CaseworkEmpty message={t('exception.empty')} />}
        {exception && (
          <PanelSection title={`Exception ${exception.id}`}>
            <ExceptionSummary exception={exception} />
          </PanelSection>
        )}
        {appeal && (
          <PanelSection title={`Appeal ${appeal.id}`}>
            <AppealSummary appeal={appeal} />
          </PanelSection>
        )}
      </LiveRegion>
    </Stack>
  );
}
