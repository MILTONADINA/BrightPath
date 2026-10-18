/**
 * Vendor Dashboard
 * Financial metrics for platform vendor role
 * Shows revenue, subscriptions, and growth - NO access to student/school data
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BusinessIcon from "@mui/icons-material/Business";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import PeopleIcon from "@mui/icons-material/People";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TrendingFlatIcon from "@mui/icons-material/TrendingFlat";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { formatMoneyWithCurrencySymbol } from "@/lib/currency-code-display";
import { PLAN_CATALOG_CURRENCY } from "@/lib/platform-billing";
import { useVendorMetrics } from "@/hooks/useVendor";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";
import {
  divideExactMoneyByInteger,
  normalizeExactMoney,
} from "@/lib/exact-money";

/**
 * Every money figure on this page is derived from `plan_catalog.monthly_price_cents`
 * (backend platform-stats.service.ts `getActiveSubscriptionMrr`). That price book
 * has NO currency column and the platform publishes it in USD
 * (`PLAN_CATALOG_CURRENCY`), so the figures must be labelled with that constant.
 * Text stays exact through the bigint-backed currency formatter.
 */
const PLATFORM_MONEY_CURRENCY = PLAN_CATALOG_CURRENCY;

/** A measurement the API did not return is shown as a placeholder, never as 0. */
const NO_MEASUREMENT = "—";

/**
 * A measurement is a finite number the API actually sent. Anything else
 * (absent payload, null, NaN) is NOT a measurement and must render as
 * `NO_MEASUREMENT` — substituting a plausible 0 is INV-TRUTH-002's falsifier.
 */
function measured(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function measuredMoney(value: unknown): string | null {
  return typeof value === 'string' ? normalizeExactMoney(value) : null;
}

/**
 * A signed measurement keeps its sign and its direction: the "+" and the upward
 * arrow are not decoration, they are a claim about the sign of `growthRate`
 * (INV-TRUTH-002).
 */
function growthDelta(growthRate: number) {
  const rounded = Math.round(growthRate * 100) / 100;
  if (rounded > 0) {
    return { Icon: TrendingUpIcon, color: "success.main", label: `+${rounded}%` };
  }
  if (rounded < 0) {
    return { Icon: TrendingDownIcon, color: "error.main", label: `${rounded}%` };
  }
  return { Icon: TrendingFlatIcon, color: "text.secondary", label: "0%" };
}

export default function VendorDashboard() {
  const { data: metrics, isLoading, error } = useVendorMetrics();

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 3 }}>
        <PageHeader
          title="Vendor Dashboard"
          description="Platform financial overview"
        />
        <Card sx={{ mt: 3 }}>
          <CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
            Failed to load metrics. Please try again.
          </CardContent>
        </Card>
      </Box>
    );
  }

  const mrr = measuredMoney(metrics?.monthlyRecurringRevenue);
  const growthRate = measured(metrics?.growthRate);
  const activeTenants = measured(metrics?.activeTenants);
  const totalTenants = measured(metrics?.totalTenants);
  const churnRate = measured(metrics?.churnRate);
  // USD divided by a dimensionless tenant count is still USD. With no active
  // tenants there is no per-tenant figure to state — that is a placeholder,
  // not a zero.
  const revenuePerTenant =
    mrr !== null && activeTenants !== null && activeTenants > 0
      ? divideExactMoneyByInteger(mrr, activeTenants)
      : null;
  const delta = growthRate !== null ? growthDelta(growthRate) : null;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 3 }}>
      <PageHeader
        title="Vendor Dashboard"
        description="Platform financial overview and subscription metrics"
      />

      {/* Key Metrics */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Monthly Revenue</CardTitle>
            <AttachMoneyIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {mrr !== null
                ? formatMoneyWithCurrencySymbol(mrr, PLATFORM_MONEY_CURRENCY)
                : NO_MEASUREMENT}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5, display: 'flex', alignItems: 'center' }}>
              {delta ? (
                <>
                  <delta.Icon sx={{ height: 12, width: 12, mr: 0.5, color: delta.color }} />
                  {delta.label} from last month
                </>
              ) : (
                <>{NO_MEASUREMENT} from last month</>
              )}
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Active Tenants</CardTitle>
            <BusinessIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{activeTenants ?? NO_MEASUREMENT}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              of {totalTenants ?? NO_MEASUREMENT} total tenants
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Churn Rate</CardTitle>
            <TrendingDownIcon sx={{ height: 20, width: 20, color: 'warning.dark' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {churnRate !== null ? `${churnRate.toFixed(1)}%` : NO_MEASUREMENT}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              {/* A measured 0% churn is healthy retention — the old `churnRate &&`
                  test read the measurement's falsiness as "unknown" and labelled a
                  perfect month "Needs attention". */}
              {churnRate !== null
                ? (churnRate < 5 ? "Healthy retention" : "Needs attention")
                : NO_MEASUREMENT}
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Avg Revenue/Tenant</CardTitle>
            <CreditCardIcon sx={{ height: 20, width: 20, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {revenuePerTenant !== null
                ? formatMoneyWithCurrencySymbol(
                    revenuePerTenant,
                    PLATFORM_MONEY_CURRENCY,
                  )
                : NO_MEASUREMENT}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>per month</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Security Notice */}
      <Card sx={{ borderColor: 'info.light', bgcolor: (t) => alpha(t.palette.info.main, 0.06) }}>
        <CardContent sx={{ py: 2 }}>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'primary.main', display: 'flex', alignItems: 'center', gap: 1 }}>
            <PeopleIcon sx={{ height: 16, width: 16 }} />
            <span>
              <strong>Data Privacy:</strong> As vendor, you only have access to aggregated financial metrics.
              Individual school, student, or grade data is not accessible from this dashboard.
            </span>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
