/**
 * FR-021: the shared-device, low-literacy payer screen. Icon plus words (never
 * colour alone), short sentences from the localisation catalogue, 48px touch
 * targets, one reading order: heading, fee, status, what to do, actions.
 * It offers no pay or retry-pay action; "Check again" only re-reads status.
 */
import { useEffect, useRef } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import HourglassTopIcon from '@mui/icons-material/HourglassTop';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import HighlightOffIcon from '@mui/icons-material/HighlightOff';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import { useTranslation } from 'react-i18next';
import { TARGET_SX } from '../CollectionStates.helpers';
import type { PayerView as PayerViewModel } from './payer-view-model';

const ICONS = {
  reconciliation_pending: HourglassTopIcon,
  reserved: HourglassTopIcon,
  settled: CheckCircleOutlineIcon,
  failed: HighlightOffIcon,
  unknown: HelpOutlineIcon,
} as const;

export interface PayerPaymentViewProps {
  view: PayerViewModel;
  busy: boolean;
  onCheckAgain: () => void;
  onFinish: () => void;
}

export function PayerPaymentView({ view, busy, onCheckAgain, onFinish }: PayerPaymentViewProps) {
  const { t } = useTranslation('payments');
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const Icon = ICONS[view.kind];
  const base = `payer_view.status.${view.kind}`;
  return (
    <Box component="section" aria-labelledby="payer-title" sx={{ maxWidth: 560, p: 2 }}>
      <Typography id="payer-title" ref={heading} tabIndex={-1} variant="h5" component="h1">
        {t('payer_view.title')}
      </Typography>
      {view.amountText && (
        <Box sx={{ my: 2 }}>
          <Typography variant="body1" component="p">{t('payer_view.amount_label')}</Typography>
          <Typography variant="h4" component="p" aria-label={view.amountName ?? undefined}>
            {view.amountText}
          </Typography>
        </Box>
      )}
      <Box
        role="status"
        aria-live="polite"
        data-status-kind={view.kind}
        sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', my: 2 }}
      >
        <Icon aria-hidden="true" />
        <Box>
          <Typography variant="h6" component="p">{t(`${base}.label`)}</Typography>
          <Typography variant="body1" component="p">{t(`${base}.guidance`)}</Typography>
        </Box>
      </Box>
      <Typography variant="h6" component="h2">{t('payer_view.alternatives_title')}</Typography>
      <Box component="ul" sx={{ pl: 3, my: 1 }}>
        <li><Typography variant="body1">{t('payer_view.alternative_office')}</Typography></li>
        <li><Typography variant="body1">{t('payer_view.alternative_help')}</Typography></li>
      </Box>
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mt: 2 }}>
        <Button variant="outlined" sx={TARGET_SX} disabled={busy} onClick={onCheckAgain}>
          {t('payer_view.check_again')}
        </Button>
        <Button variant="contained" sx={TARGET_SX} onClick={onFinish}>
          {t('payer_view.finish')}
        </Button>
      </Box>
    </Box>
  );
}
