import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Box from "@mui/material/Box";
import { summariseTrend, type TrendPoint } from "./kcse-trend";

interface KCSETrendCardProps {
  /** The tenant's own `kcse_results` means, one per year that HAS results. */
  yearlyTrend: TrendPoint[] | undefined;
}

/**
 * The multi-year mean chart and its summary line.
 *
 * The summary used to be the string literal "Consistent improvement over 5
 * years: +8.3 points from 2021 to 2025", printed underneath the tenant's own
 * bars. It is now computed from those same bars: the bars can descend, the
 * service `continue`s over years with no results (so there may be fewer than
 * five), and the picker offers 2022-2025 rather than the fixed years the
 * sentence named.
 */
export function KCSETrendCard({ yearlyTrend }: KCSETrendCardProps) {
  const points = yearlyTrend ?? [];
  const trend = summariseTrend(points);
  const up = (trend?.delta ?? 0) >= 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <TrendingUpIcon sx={{ height: 20, width: 20 }} />
          {/* Not "5-Year": the chart holds whatever years have results. */}
          {points.length > 0 ? `${points.length}-Year Performance Trend` : 'Performance Trend'}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {points.length === 0 ? (
          <Box sx={{ color: 'text.secondary' }} data-testid="kcse-trend-empty">
            No results have been imported for any year yet.
          </Box>
        ) : (
          <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: '256px' }}>
            {points.map((year) => (
              <Box key={year.year} sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <Box
                  sx={{ width: '100%', bgcolor: 'primary.main', borderTopLeftRadius: 4, borderTopRightRadius: 4, transition: 'all 150ms', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', height: `${year.mean * 3}px` }}
                >
                  <Box component="span" sx={{ color: 'common.white', fontSize: '0.875rem', fontWeight: 700, mb: 1 }}>{year.mean}%</Box>
                </Box>
                <Box sx={{ mt: 1, fontWeight: 500 }}>{year.year}</Box>
              </Box>
            ))}
          </Box>
        )}
        {trend && (
          <Box
            sx={{ mt: 3, p: 2, bgcolor: up ? 'green.50' : 'error.light', borderRadius: '8px' }}
            data-testid="kcse-trend-callout"
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: up ? 'green.700' : 'error.dark' }}>
              {up ? (
                <TrendingUpIcon sx={{ height: 20, width: 20 }} />
              ) : (
                <TrendingDownIcon sx={{ height: 20, width: 20 }} />
              )}
              <Box component="span" sx={{ fontWeight: 500 }}>
                {up ? 'Improvement' : 'Decline'} over {trend.years} years:{' '}
                {trend.delta > 0 ? '+' : ''}{trend.delta} points from {trend.firstYear} to {trend.lastYear}
              </Box>
            </Box>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
