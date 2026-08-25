/**
 * Renderers for owner-analytics metrics that may not have been measured.
 *
 * INV-TRUTH-002: a number shown to a user must be computed from that tenant's
 * data. The owner analytics endpoints return literal placeholders for metrics
 * nothing computes (see lib/api/owner/analytics-measured-metrics.ts), and the
 * API layer maps those to `null`. `null` must therefore be visually and
 * structurally distinct from a genuine measurement — never "0", "0%", "0.00"
 * or a currency-formatted zero, and never a threshold badge that implies the
 * figure was compared against a target.
 */

import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";

export const NOT_MEASURED_LABEL = "Not measured";

const NOT_MEASURED_HINT =
  "The analytics API does not report this figure yet — this is not a measured zero.";

export function NotMeasured() {
  return (
    <Tooltip title={NOT_MEASURED_HINT}>
      <Box
        component="span"
        aria-label={NOT_MEASURED_LABEL}
        sx={{ color: "text.disabled", fontStyle: "italic", fontSize: "0.875rem" }}
      >
        {NOT_MEASURED_LABEL}
      </Box>
    </Tooltip>
  );
}

/** Money is only reportable together with its denomination. */
export function MeasuredMoney({
  amount,
  currency,
}: {
  amount?: string | null;
  currency?: string | null;
}) {
  if (amount == null || !currency) return <NotMeasured />;
  return <>{formatCurrency(amount, currency)}</>;
}

export function MeasuredRate({
  value,
  goodAtLeast,
}: {
  value?: number | null;
  goodAtLeast: number;
}) {
  if (value == null) return <NotMeasured />;
  return (
    <Badge variant={value >= goodAtLeast ? "default" : "secondary"}>
      {value}%
    </Badge>
  );
}

export function MeasuredGpa({ value }: { value?: number | null }) {
  if (value == null) return <NotMeasured />;
  return <>{value.toFixed(2)}</>;
}

export function MeasuredPercentText({ value }: { value?: number | null }) {
  if (value == null) return <NotMeasured />;
  return <>{value}%</>;
}
