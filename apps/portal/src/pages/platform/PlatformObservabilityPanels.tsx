import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import TimelineIcon from "@mui/icons-material/Timeline";
import Box from "@mui/material/Box";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { QUOTA_BREACH_RESULT_CAP } from "@/lib/api/platform";
import type {
  PlatformPaymentIssue,
  PlatformSystemHealth,
  QuotaBreach,
} from "@/lib/api/platform";

interface QueryStateProps {
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}

function QueryUnavailable({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Box role="alert" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1, color: 'error.main' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <ErrorOutlineIcon sx={{ height: 18, width: 18 }} />
        <span>{message}</span>
      </Box>
      <Button variant="outline" size="sm" onClick={onRetry}>Retry</Button>
    </Box>
  );
}

function QueryLoading({ label }: { label: string }) {
  return <Box role="status" sx={{ color: 'text.secondary' }}>{label}</Box>;
}

interface SystemHealthCardProps extends QueryStateProps {
  health?: PlatformSystemHealth;
}

export function PlatformSystemHealthCard({
  health,
  isLoading,
  error,
  onRetry,
}: SystemHealthCardProps) {
  const statuses = health
    ? [health.database, health.storage, health.functions]
    : [];
  const healthyCount = statuses.filter((status) => status === 'healthy').length;
  const operational = statuses.length > 0 && healthyCount === statuses.length;

  return (
    <Card>
      <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
        <CardTitle sx={{ fontWeight: 500, fontSize: '0.875rem', color: 'text.secondary' }}>System Health</CardTitle>
        <TimelineIcon sx={{ height: 20, width: 20, color: operational ? 'success.main' : 'text.secondary' }} />
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <QueryLoading label="Loading system health…" />
        ) : error || !health ? (
          <QueryUnavailable message="System health unavailable" onRetry={onRetry} />
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{healthyCount} / {statuses.length} healthy</Box>
            <Badge variant={operational ? 'outline' : 'destructive'} sx={{ alignSelf: 'flex-start' }}>
              {operational ? 'Operational' : 'Degraded'}
            </Badge>
            <Box component="p" sx={{ fontSize: '0.7rem', color: 'text.secondary' }}>
              Last checked: {health.lastChecked}
            </Box>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}

interface PaymentIssuesCardProps extends QueryStateProps {
  paymentIssues?: { count: number; tenants: PlatformPaymentIssue[] };
  onNavigate: (path: string) => void;
}

export function PlatformPaymentIssuesCard({
  paymentIssues,
  isLoading,
  error,
  onRetry,
  onNavigate,
}: PaymentIssuesCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Payment Issues</CardTitle>
        <CardDescription>Tenants with payment problems</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <QueryLoading label="Loading payment issues…" />
        ) : error || !paymentIssues ? (
          <QueryUnavailable message="Payment issue data unavailable" onRetry={onRetry} />
        ) : paymentIssues.count > 0 ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box component="span" sx={{ fontSize: '0.875rem' }}>Overdue Subscriptions</Box>
              <Badge variant="destructive">{paymentIssues.count}</Badge>
            </Box>
            {paymentIssues.tenants.slice(0, 3).map((tenant) => (
              <Box key={tenant.tenant_id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                <span>{tenant.tenants?.name || "Unknown"}</span>
                <Button variant="ghost" size="sm" onClick={() => onNavigate(`/platform-admin/tenants/${tenant.tenant_id}?action=suspend`)}>Suspend</Button>
              </Box>
            ))}
            <Button variant="outline" sx={{ width: '100%', mt: 1 }} onClick={() => onNavigate("/platform-admin/subscriptions")}>
              View All Payment Issues <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
            </Button>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            <Box component="p">No payment issues at this time</Box>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}

interface UsageAnalyticsCardProps extends QueryStateProps {
  quotaBreaches?: QuotaBreach[];
  onNavigate: (path: string) => void;
}

export function PlatformUsageAnalyticsCard({
  quotaBreaches,
  isLoading,
  error,
  onRetry,
  onNavigate,
}: UsageAnalyticsCardProps) {
  const breachCount = quotaBreaches?.length ?? 0;
  // INV-TRUTH-004: /platform/quota-breaches is hard-capped at 50 without total
  // metadata. At the cap this is a lower bound, never a complete breach count.
  const breachCountLabel = breachCount === QUOTA_BREACH_RESULT_CAP ? `${breachCount}+` : breachCount;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Usage Analytics</CardTitle>
        <CardDescription>Feature adoption and quota monitoring</CardDescription>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
          <Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>Feature Adoption</Box>
            <Badge variant="outline">Not monitored</Badge>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Adoption telemetry is not currently collected.</Box>
          </Box>
          <Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>Quota Breaches</Box>
            {isLoading ? (
              <QueryLoading label="Loading quota breaches…" />
            ) : error || !quotaBreaches ? (
              <QueryUnavailable message="Quota breach data unavailable" onRetry={onRetry} />
            ) : (
              <>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{breachCountLabel}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{`Current breach feed; capped at ${QUOTA_BREACH_RESULT_CAP}`}</Box>
              </>
            )}
          </Box>
          <Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>Performance Metrics</Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, fontSize: '0.875rem' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><span>API Response Time</span><Badge variant="outline">Not monitored</Badge></Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><span>Error Rate</span><Badge variant="outline">Not monitored</Badge></Box>
            </Box>
          </Box>
        </Box>
        <Button variant="outline" sx={{ width: '100%', mt: 2 }} onClick={() => onNavigate("/platform-admin/tenant-analytics")}>
          View Detailed Analytics <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
        </Button>
      </CardContent>
    </Card>
  );
}
