/**
 * FR-001 / FR-002 / US-49.1 metric tile. Every tile shows the measure,
 * denominator, nonresponse, window, as-of and completeness label. A tile
 * with no approved definition reads "Not measured" and names what is missing
 * (to administrators); it never shows a zero placeholder, and it never shows
 * "Complete" unless both the denominator and the nonresponse count exist.
 * A withdrawn claim reads "Withdrawn" and carries no figure.
 */
import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import type { AlumniMetricRead } from '@/lib/api/alumni-outcomes';
import { METRIC_DEFINITION_ELEMENTS } from '@/lib/api/alumni-outcomes';
import { formatDay, nameElements } from './OutcomeStates';

export type TileLabel = 'Complete' | 'Incomplete' | 'Not measured' | 'Withdrawn' | 'Hidden';

/** The label a tile may carry; "Complete" needs denominator AND nonresponse. */
export function tileLabel(metric: AlumniMetricRead | null, withdrawn = false): TileLabel {
  if (withdrawn || metric?.state === 'WITHDRAWN') return 'Withdrawn';
  if (!metric) return 'Not measured';
  if (metric.suppressed) return 'Hidden';
  if (metric.completeness === 'NOT_MEASURED') return 'Not measured';
  if (metric.denominator === null || metric.numerator === null) return 'Not measured';
  if (metric.completeness === 'COMPLETE' && metric.nonresponse_count !== null) return 'Complete';
  return 'Incomplete';
}

const CHIP_COLOR: Record<TileLabel, 'success' | 'warning' | 'default' | 'error' | 'info'> = {
  Complete: 'success',
  Incomplete: 'warning',
  'Not measured': 'default',
  Withdrawn: 'error',
  Hidden: 'info',
};

function Line({ term, children }: { term: string; children: ReactNode }) {
  return (
    <Box component="div" sx={{ display: 'flex', gap: 1, fontSize: '0.875rem' }}>
      <Box component="dt" sx={{ color: 'text.secondary', minWidth: 104 }}>{term}</Box>
      <Box component="dd" sx={{ m: 0 }}>{children}</Box>
    </Box>
  );
}

export interface MetricTileProps {
  /** Human name of the measure; required because the read omits it today. */
  title: string;
  metric: AlumniMetricRead | null;
  withdrawn?: boolean;
  isAdmin: boolean;
  actions?: ReactNode;
}

export function MetricTile({ title, metric, withdrawn = false, isAdmin, actions }: MetricTileProps) {
  const label = tileLabel(metric, withdrawn);
  const measured = label === 'Complete' || label === 'Incomplete';
  const missing = metric ? metric.missing_elements : [...METRIC_DEFINITION_ELEMENTS];
  return (
    <Card
      variant="outlined"
      tabIndex={0}
      aria-label={`${title}: ${label}`}
      data-testid="alumni-metric-tile"
      data-label={label}
      sx={{ '&:focus-visible': { outline: 2, outlineColor: 'primary.main' } }}
    >
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
          <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>{title}</Typography>
          <Chip size="small" label={label} color={CHIP_COLOR[label]} />
        </Box>
        {label === 'Withdrawn' && (
          <Alert severity="error" variant="outlined" role="note">
            Withdrawn: this claim was revoked after a correction. No figure is shown.
          </Alert>
        )}
        {label === 'Hidden' && (
          <Alert severity="info" variant="outlined" role="note">Hidden: fewer than 10 people.</Alert>
        )}
        {label === 'Not measured' && (
          <Alert severity="info" variant="outlined" role="note">
            {!metric
              ? 'Not measured: no approved definition exists.'
              : missing.length > 0
                ? 'Not measured: the definition is incomplete.'
                : 'Not measured: no supported value has been reported, or collection was stopped.'}
            {isAdmin && missing.length > 0 && (
              <Box component="span" sx={{ display: 'block', mt: 0.5 }}>
                Missing: {nameElements(missing)}.
              </Box>
            )}
          </Alert>
        )}
        <Box component="dl" sx={{ m: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          <Line term="Measure">
            {measured ? `${metric!.numerator} of ${metric!.denominator}` : 'Not measured'}
          </Line>
          <Line term="Denominator">{measured ? metric!.denominator : 'Not reported'}</Line>
          <Line term="Nonresponse">
            {measured && metric!.nonresponse_count !== null
              ? `${metric!.nonresponse_count} did not respond`
              : 'Not reported'}
          </Line>
          <Line term="Window">{metric?.window ?? 'Not reported'}</Line>
          <Line term="As of">{metric?.as_of ? formatDay(metric.as_of) : 'Not reported'}</Line>
          <Line term="Completeness">{label}</Line>
        </Box>
        {actions}
      </CardContent>
    </Card>
  );
}
