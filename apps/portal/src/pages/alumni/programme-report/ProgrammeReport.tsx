// Feature 45 staff "Programme report" (FR-007, US-45.5).
// Route (wired by the integrator): /alumni/mentorship/programme-report.
//
// - Per measure: "Not collected" as text when no current inventory covers it;
//   exact observed / denominator / nonresponse / completeness when collected.
// - States: loading, error (distinct from empty), denied (capability absent or
//   disabled operation), offline (connected-only: nothing is cached; the last
//   report is cleared so a stale figure is never shown offline).

import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  getProgrammeReport,
  type EventInventory,
  type EventInventoryKill,
  type ProgrammeReport as Report,
} from '@/lib/api/alumni-programme-report';
import { OfflineNotice, ReleaseDisabledNotice } from '../mentorship/mentorship-ui';
import { formatDate, TARGET_SX, useFocusReturn } from '../mentorship/mentorship-ui.helpers';
import InventoryApproveDialog from './InventoryApproveDialog';
import InventoryKillDialog from './InventoryKillDialog';
import InventoryPanel from './InventoryPanel';
import { MeasureCard, type ReportError } from './programme-report-ui';
import { classifyReportError, isDenied, REPORT_ERROR_TEXT } from './programme-report-ui.helpers';

type Notice = { kind: 'approved' } | { kind: 'killed' } | null;

export default function ProgrammeReport() {
  const online = useOnlineStatus();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focus = useFocusReturn(headingRef);
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<ReportError | null>(null);
  const [actionDenied, setActionDenied] = useState<ReportError | null>(null);
  const [details, setDetails] = useState<EventInventory | null>(null);
  const [dialog, setDialog] = useState<'approve' | 'kill' | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!online) {
      // Connected-only: drop the in-memory report rather than show it stale.
      setReport(null);
      setLoading(false);
      return;
    }
    let live = true;
    setLoading(true);
    setLoadError(null);
    getProgrammeReport()
      .then((r) => {
        if (live) setReport(r);
      })
      .catch((e: unknown) => {
        if (!live) return;
        setReport(null);
        setLoadError(classifyReportError(e));
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [online, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  const openDialog = (which: 'approve' | 'kill') => {
    focus.remember();
    setNotice(null);
    setDialog(which);
  };
  const closeDialog = () => {
    setDialog(null);
    focus.restore();
  };
  const onApproved = (inv: EventInventory) => {
    setDetails(inv);
    setNotice({ kind: 'approved' });
    closeDialog();
    reload();
  };
  const onKilled = (k: EventInventoryKill) => {
    setDetails((d) => (d && d.id === k.id ? null : d));
    setNotice({ kind: 'killed' });
    closeDialog();
    reload();
  };
  const onDenied = (e: ReportError) => {
    setActionDenied(e);
    closeDialog();
  };

  const heading = (
    <Typography component="h1" variant="h4" ref={headingRef} tabIndex={-1} sx={{ outline: 'none' }}>
      Mentorship programme report
    </Typography>
  );

  if (!online) {
    return (
      <Box sx={{ p: 3 }}>
        <Stack spacing={2}>
          {heading}
          <OfflineNotice what="The programme report" />
        </Stack>
      </Box>
    );
  }

  if (loadError && isDenied(loadError)) {
    return (
      <Box sx={{ p: 3 }}>
        <Stack spacing={2} data-testid="programme-report-denied">
          {heading}
          {loadError.kind === 'release-disabled' ? (
            <ReleaseDisabledNotice />
          ) : (
            <Alert severity="info" role="status">
              You do not have permission to view the mentorship programme report.
            </Alert>
          )}
        </Stack>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      <Stack spacing={2}>
        {heading}
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Measures are collected only under a separately approved event inventory. A measure with no
          current inventory reads &quot;Not collected&quot;; missing observations are never counted as
          successful mentorship. Withdrawn participants are excluded.
        </Typography>

        {notice?.kind === 'approved' && (
          <Alert severity="success" role="status">
            Inventory approved. Collection starts on its effective date for the measures it covers.
          </Alert>
        )}
        {notice?.kind === 'killed' && (
          <Alert severity="success" role="status">
            Kill switch applied. Collection and projection have stopped for this inventory.
          </Alert>
        )}

        {loading && (
          <Stack direction="row" spacing={1} alignItems="center" role="status" data-testid="programme-report-loading">
            <CircularProgress size={24} aria-hidden />
            <Typography>Loading the programme report…</Typography>
          </Stack>
        )}

        {!loading && loadError && (
          <Stack spacing={1} data-testid="programme-report-error">
            <Alert severity="error" role="alert" data-error-kind={loadError.kind}>
              {REPORT_ERROR_TEXT[loadError.kind]}
            </Alert>
            <Box>
              <Button variant="outlined" onClick={reload} sx={TARGET_SX}>
                Try again
              </Button>
            </Box>
          </Stack>
        )}

        {!loading && !loadError && report && (
          <>
            <Typography variant="body2" data-testid="programme-report-generated">
              Report generated {formatDate(report.generatedAt)}.
            </Typography>
            <Box
              sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' } }}
              data-testid="programme-report-measures"
            >
              {report.measures.map((m) => (
                <MeasureCard key={m.kind} measure={m} />
              ))}
            </Box>
            <InventoryPanel
              inventoryId={report.inventoryId}
              details={details}
              actionsDenied={actionDenied !== null}
              online={online}
              onApprove={() => openDialog('approve')}
              onKill={() => openDialog('kill')}
            />
          </>
        )}
      </Stack>

      <InventoryApproveDialog
        open={dialog === 'approve'}
        onClose={closeDialog}
        onApproved={onApproved}
        onDenied={onDenied}
      />
      {report?.inventoryId && (
        <InventoryKillDialog
          open={dialog === 'kill'}
          inventoryId={report.inventoryId}
          onClose={closeDialog}
          onKilled={onKilled}
          onDenied={onDenied}
        />
      )}
    </Box>
  );
}
