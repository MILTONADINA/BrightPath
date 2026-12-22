import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import AlertTitle from '@mui/material/AlertTitle';
import { insightsRefusal, UNAVAILABLE_STATES, type InsightsRefusal } from './InsightsPanel.unavailable';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import Chip from '@mui/material/Chip';
import Skeleton from '@mui/material/Skeleton';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import RefreshIcon from '@mui/icons-material/Refresh';
import EventBusyIcon from '@mui/icons-material/EventBusy';
import SchoolIcon from '@mui/icons-material/School';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import { backendApi } from '@/lib/api/backend-api-client';
import { prodConsole } from "@/lib/production-logger";
import { toast } from "sonner";

interface Insight {
  category: 'attendance' | 'academic' | 'finance';
  severity: 'info' | 'warning' | 'critical';
  title: string;
  description: string;
  affectedCount: number;
}

const categoryIcon = {
  attendance: <EventBusyIcon fontSize="small" />,
  academic: <SchoolIcon fontSize="small" />,
  finance: <AccountBalanceIcon fontSize="small" />,
};

const severityColor = {
  critical: 'error.main',
  warning: 'warning.main',
  info: 'info.main',
};

export function InsightsPanel() {
  const queryClient = useQueryClient();

  // A refused refresh outlives nothing newer: a later successful read supersedes it.
  const [refused, setRefused] = useState<{ code: InsightsRefusal; readAt: number } | null>(null);

  const { data, dataUpdatedAt, isLoading, error } = useQuery({
    queryKey: ['ai-insights'],
    queryFn: async () => {
      const res = await backendApi.get<{ insights: Insight[] }>('/analytics/insights');
      return res.data;
    },
    staleTime: 3600000,
    // A refusal is the answer; every other failure keeps the client's own retry rule.
    retry: (failureCount, failure) => {
      if (insightsRefusal(failure)) return false;
      const inherited = queryClient.getDefaultOptions().queries?.retry ?? 3;
      if (typeof inherited === 'function') return inherited(failureCount, failure);
      return typeof inherited === 'number' ? failureCount < inherited : inherited;
    },
  });

  const handleRefresh = async () => {
    try {
      await backendApi.post('/analytics/insights/refresh');
      setRefused(null);
      void queryClient.invalidateQueries({ queryKey: ['ai-insights'] });
    } catch (error: unknown) {
      prodConsole.error("[InsightsPanel] Failed to refresh insights:", error);
      const code = insightsRefusal(error);
      if (code) setRefused({ code, readAt: dataUpdatedAt });
      else toast.error("Failed to refresh insights. Please try again.");
    }
  };

  const refusal = insightsRefusal(error) ?? (refused?.readAt === dataUpdatedAt ? refused.code : null);
  const unavailable = refusal ? UNAVAILABLE_STATES[refusal] : null;
  // INV-TRUTH-247: while refused, no figure from an earlier answer is shown.
  const insights = unavailable ? [] : ((data as { insights?: Insight[] })?.insights ?? []);
  const retry = <Button size="small" onClick={() => { void handleRefresh(); }}>Retry</Button>;

  return (
    <Card sx={{ mb: 3 }}>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AutoAwesomeIcon color="primary" />
            <Typography variant="h6" fontWeight={600}>AI Insights</Typography>
            {insights.length > 0 && <Chip label={insights.length} size="small" color="primary" />}
          </Box>
          <IconButton onClick={() => { void handleRefresh(); }} size="small" title="Refresh insights">
            <RefreshIcon />
          </IconButton>
        </Box>

        {isLoading && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {[1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={80} />)}
          </Box>
        )}

        {unavailable && (
          <Alert severity="warning" action={unavailable.canRetry ? retry : undefined}>
            <AlertTitle>{unavailable.title}</AlertTitle>
            {unavailable.detail}
          </Alert>
        )}

        {error && !unavailable && (
          <Alert severity="error" action={retry}>
            Failed to load insights
          </Alert>
        )}

        {!isLoading && !error && !unavailable && insights.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
            Add more student data to unlock AI insights
          </Typography>
        )}

        {insights.map((insight, i) => (
          <Card key={i} variant="outlined" sx={{ mb: 1.5, borderLeft: 4, borderColor: severityColor[insight.severity] }}>
            <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                {categoryIcon[insight.category]}
                <Typography variant="subtitle1" fontWeight={600}>{insight.title}</Typography>
              </Box>
              <Typography variant="body2" color="text.secondary">{insight.description}</Typography>
              {insight.affectedCount > 0 && (
                <Typography variant="caption" color="text.disabled" sx={{ mt: 0.5, display: 'block' }}>
                  Affects {insight.affectedCount} students
                </Typography>
              )}
            </CardContent>
          </Card>
        ))}
      </CardContent>
    </Card>
  );
}
