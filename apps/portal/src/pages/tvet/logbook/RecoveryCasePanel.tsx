/**
 * Recovery-case panel (US-92.4 unsafe activity; US-92.7 unsafe site, changed
 * supervisor, device loss). Shows each case's state, human owner routes and a
 * truthful device-loss statement. Routes are emergency, transfer, review or
 * explicit incomplete (plus truthful loss where the catalogue allows it).
 */

import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { PlacementCase, PlacementCaseCatalogueEntry, PlacementCaseRoute } from './logbook-wire-types';
import { OpenCaseDialog, RouteCaseDialog } from './RecoveryCaseDialogs';
import { classifyLogbookError, LOGBOOK_ERROR_TEXT } from './logbook-errors';
import {
  CASE_KIND_TEXT,
  CASE_ROUTE_TEXT,
  CASE_STATE_TEXT,
  deviceLossText,
  unsafeActivityActive,
} from './logbook-view-helpers';

interface RecoveryCasePanelProps {
  placementId: string;
  placementVersion: number | null;
  ownerId: string | null;
  cases: PlacementCase[] | undefined;
  casesLoading: boolean;
  casesError: unknown;
  hasMoreCases: boolean;
  onNextCases: () => void;
  catalogue: PlacementCaseCatalogueEntry[] | undefined;
}

export function routesFor(
  catalogue: PlacementCaseCatalogueEntry[] | undefined,
  kind: string,
): PlacementCaseRoute[] {
  // Deny by default: a kind missing from the catalogue offers no route.
  return catalogue?.find((c) => c.kind === kind)?.recoveryRoutes ?? [];
}

function CaseRow({ c, onRoute }: { c: PlacementCase; onRoute: (c: PlacementCase) => void }) {
  return (
    <Paper variant="outlined" sx={{ p: 2 }} data-testid={`case-${c.id}`}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
        <Typography variant="subtitle2" component="h4">
          {CASE_KIND_TEXT[c.kind] ?? c.kind}
        </Typography>
        <Chip size="small" variant="outlined" label={CASE_STATE_TEXT[c.state] ?? c.state} />
        <Typography variant="caption" color="text.secondary">
          Case version {c.case_version}
        </Typography>
        {c.suspended_placement && (
          <Chip size="small" color="error" variant="outlined" label="Placement suspended" />
        )}
      </Stack>
      <Typography variant="body2" sx={{ mt: 1, whiteSpace: 'pre-wrap' }}>
        {c.reason}
      </Typography>
      {c.kind === 'device_loss' && (
        <Alert severity="warning" sx={{ mt: 1 }} role="status" data-testid={`device-loss-${c.id}`}>
          {deviceLossText(c)}
        </Alert>
      )}
      {c.routes && c.routes.length > 0 && (
        <Box component="ul" sx={{ m: 0, mt: 1, pl: 3 }}>
          {c.routes.map((r) => (
            <li key={r.id}>
              <Typography variant="body2">
                {CASE_ROUTE_TEXT[r.route] ?? r.route} recorded (from case version {r.base_case_version})
                {r.closes_case ? '; closed the case' : ''}
              </Typography>
            </li>
          ))}
        </Box>
      )}
      {c.state !== 'closed' && (
        <Button size="small" sx={{ mt: 1 }} onClick={() => onRoute(c)}>
          Choose recovery route
        </Button>
      )}
    </Paper>
  );
}

export function RecoveryCasePanel(props: RecoveryCasePanelProps) {
  const { cases, casesLoading, casesError, catalogue } = props;
  const [openNew, setOpenNew] = useState(false);
  const [routing, setRouting] = useState<PlacementCase | null>(null);
  const [dialogKey, setDialogKey] = useState(0);
  const bump = () => setDialogKey((k) => k + 1);

  return (
    <Paper component="section" aria-labelledby="recovery-heading" variant="outlined" sx={{ p: 2 }}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography id="recovery-heading" variant="h6" component="h2">
          Recovery cases
        </Typography>
        <Button
          variant="outlined"
          onClick={() => {
            bump();
            setOpenNew(true);
          }}
          disabled={props.placementVersion === null || !props.ownerId}
        >
          Open case
        </Button>
      </Stack>
      {props.placementVersion === null && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
          Opening a case needs the placement version, which could not be read.
        </Typography>
      )}
      {unsafeActivityActive(cases) && (
        <Alert severity="error" sx={{ mb: 2 }} role="alert">
          Unsafe activity is recorded for this placement. Work and attestation are stopped until a
          person routes the case to emergency, transfer, review or explicit incomplete.
        </Alert>
      )}
      {casesLoading && <Skeleton variant="rectangular" height={64} />}
      {!!casesError && (
        <Alert severity="error">{LOGBOOK_ERROR_TEXT[classifyLogbookError(casesError).kind]}</Alert>
      )}
      {!casesLoading && !casesError && (cases?.length ?? 0) === 0 && (
        <Typography variant="body2" color="text.secondary">
          No recovery cases.
        </Typography>
      )}
      <Stack spacing={2}>
        {(cases ?? []).map((c) => (
          <CaseRow
            key={c.id}
            c={c}
            onRoute={(row) => {
              bump();
              setRouting(row);
            }}
          />
        ))}
      </Stack>
      {props.hasMoreCases && (
        <Button size="small" sx={{ mt: 2 }} onClick={props.onNextCases}>
          Next cases
        </Button>
      )}

      {openNew && (
        <OpenCaseDialog
          key={`open-${dialogKey}`}
          open
          placementId={props.placementId}
          placementVersion={props.placementVersion}
          ownerId={props.ownerId}
          onClose={() => setOpenNew(false)}
        />
      )}
      {routing && (
        <RouteCaseDialog
          key={`route-${dialogKey}`}
          open
          caseRow={routing}
          allowedRoutes={routesFor(catalogue, routing.kind)}
          onClose={() => setRouting(null)}
        />
      )}
    </Paper>
  );
}
