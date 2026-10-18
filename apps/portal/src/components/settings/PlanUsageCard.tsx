import type { ReactNode } from 'react';
import BoltIcon from '@mui/icons-material/Bolt';
import ChatIcon from '@mui/icons-material/Chat';
import PeopleIcon from '@mui/icons-material/People';
import StorageIcon from '@mui/icons-material/Storage';
import { Box, CircularProgress } from '@mui/material';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { ErrorState } from '@/components/shared/ErrorState';
import type { UsageData } from '@/hooks/useUsageTracking';

type MetricKey = 'seats_used' | 'sms_sent' | 'whatsapp_sent' | 'storage_gb' | 'api_calls';

interface PlanUsageCardProps {
  usage: UsageData | null | undefined;
  parameters: Record<string, unknown>;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}

function finiteNumber(value: unknown): number | undefined {
  const parsed =
    typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : undefined;
}

function metricColor(percent: number) {
  return percent >= 90 ? 'error.main' : percent >= 75 ? 'warning.main' : 'success.main';
}

function UsageMetric({
  label,
  icon,
  used,
  limit,
  suffix = '',
}: {
  label: string;
  icon: ReactNode;
  used: number | null | undefined;
  limit: number | undefined;
  suffix?: string;
}) {
  const measured = typeof used === 'number' && Number.isFinite(used);
  const bounded = typeof limit === 'number' && limit > 0;
  const percent = measured && bounded ? Math.min((used / limit) * 100, 100) : undefined;
  const value =
    measured && bounded
      ? `${suffix ? used.toFixed(2) : used}${suffix} / ${limit}${suffix}`
      : used === null
        ? 'Not tracked'
        : 'Unavailable';
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '0.875rem',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {icon}
          <Box component="span">{label}</Box>
        </Box>
        <Box
          component="span"
          sx={{ color: percent === undefined ? 'text.secondary' : metricColor(percent) }}
        >
          {value}
        </Box>
      </Box>
      {percent !== undefined && <Progress value={percent} />}
    </Box>
  );
}

export function PlanUsageCard({
  usage,
  parameters,
  isLoading,
  error,
  onRetry,
}: PlanUsageCardProps) {
  const metrics: Array<{
    key: MetricKey;
    label: string;
    limit: number | undefined;
    icon: ReactNode;
    suffix?: string;
  }> = [
    {
      key: 'seats_used',
      label: 'Student Seats',
      limit: finiteNumber(parameters.max_seats),
      icon: <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />,
    },
    {
      key: 'sms_sent',
      label: 'SMS Messages',
      limit: finiteNumber(parameters.sms_quota),
      icon: <ChatIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />,
    },
    {
      key: 'whatsapp_sent',
      label: 'WhatsApp Messages',
      limit: finiteNumber(parameters.whatsapp_quota),
      icon: <ChatIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />,
    },
    {
      key: 'storage_gb',
      label: 'Storage',
      limit: finiteNumber(parameters.storage_gb),
      suffix: ' GB',
      icon: <StorageIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />,
    },
    {
      key: 'api_calls',
      label: 'API Calls',
      limit: finiteNumber(parameters.api_calls),
      icon: <BoltIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />,
    },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Usage &amp; Limits</CardTitle>
        <CardDescription>Monitor your resource consumption</CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {isLoading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CircularProgress size={18} />
            Loading usage…
          </Box>
        ) : error ? (
          <ErrorState error={error} title="Usage unavailable" retry={onRetry} />
        ) : (
          metrics
            .filter((metric) => metric.key === 'seats_used' || (metric.limit ?? 0) > 0)
            .map(({ key, ...metric }) => <UsageMetric key={key} {...metric} used={usage?.[key]} />)
        )}
      </CardContent>
    </Card>
  );
}
