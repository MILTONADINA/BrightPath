/**
 * FR-021 shared-device privacy: the payer's detail lives in this component's
 * memory only (no localStorage, sessionStorage, IndexedDB or URL write). It is
 * dropped when the payer finishes, when the web session changes hands, when
 * the page is hidden for good, and on unmount; a read that returns after that
 * is ignored.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { useTranslation } from 'react-i18next';
import { onWebSessionChange } from '@/lib/api/auth/web-session-core';
import { isCollectionOfflineError, isLostResponse } from '../collection-online-only';
import type { TransportCondition } from '../provider-status';
import { getPayerIntent, type PayerIntentWire } from './payer-intent-api';
import { PayerPaymentView } from './PayerPaymentView';
import { buildPayerView } from './payer-view-model';

export interface PayerPaymentFlowProps {
  intentId: string;
  fetchIntent?: (intentId: string) => Promise<PayerIntentWire>;
  onFinished?: () => void;
}

function conditionOf(error: unknown): TransportCondition {
  if (isCollectionOfflineError(error)) return 'offline';
  return isLostResponse(error) ? 'lost_response' : 'ok';
}

export function PayerPaymentFlow({
  intentId,
  fetchIntent = getPayerIntent,
  onFinished,
}: PayerPaymentFlowProps) {
  const { t, i18n } = useTranslation('payments');
  const [intent, setIntent] = useState<PayerIntentWire | null>(null);
  const [transport, setTransport] = useState<TransportCondition>('ok');
  const [phase, setPhase] = useState<'loading' | 'shown' | 'cleared'>('loading');
  const [busy, setBusy] = useState(false);
  const closed = useRef(false);

  const clear = useCallback(() => {
    closed.current = true;
    setIntent(null);
    setTransport('ok');
    setBusy(false);
    setPhase('cleared');
  }, []);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const next = await fetchIntent(intentId);
      if (closed.current) return;
      setIntent(next);
      setTransport('ok');
    } catch (error) {
      if (closed.current) return;
      setTransport(conditionOf(error));
    } finally {
      if (!closed.current) {
        setBusy(false);
        setPhase('shown');
      }
    }
  }, [fetchIntent, intentId]);

  useEffect(() => {
    closed.current = false;
    void load();
    const offSession = onWebSessionChange((event) => {
      if (event !== 'REFRESHED') clear();
    });
    window.addEventListener('pagehide', clear);
    return () => {
      closed.current = true;
      offSession();
      window.removeEventListener('pagehide', clear);
    };
  }, [load, clear]);

  if (phase === 'loading') {
    return (
      <Box role="status" aria-busy="true" aria-label={t('payer_view.loading')} sx={{ p: 2 }}>
        <Skeleton variant="rounded" height={48} />
      </Box>
    );
  }
  if (phase === 'cleared') {
    return (
      <Box role="status" sx={{ p: 2 }}>
        <Typography variant="h5" component="h1" tabIndex={-1} ref={(el: HTMLElement | null) => el?.focus()}>
          {t('payer_view.cleared_title')}
        </Typography>
        <Typography variant="body1">{t('payer_view.cleared_body')}</Typography>
      </Box>
    );
  }
  return (
    <PayerPaymentView
      view={buildPayerView(intent, transport, i18n.language)}
      busy={busy}
      onCheckAgain={() => void load()}
      onFinish={() => {
        clear();
        onFinished?.();
      }}
    />
  );
}
