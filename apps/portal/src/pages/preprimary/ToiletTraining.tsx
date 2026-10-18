import React, { useState } from 'react';
import AccessTimeIcon from "@mui/icons-material/AccessTime";

import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ChildCareIcon from "@mui/icons-material/ChildCare";
import ErrorIcon from "@mui/icons-material/Error";

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useStudents } from '@/hooks/queries/useStudents';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';

import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { formatDbDate } from '@/lib/db-calendar-date';
import { tenantToday } from '@/lib/date/tenant-day';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { fetchToiletTrainingLogs, recordToiletTrainingLog } from '@/lib/api/institution';
import { ErrorState } from '@/components/shared/ErrorState';

import Box from "@mui/material/Box";

// log_time is a @db.Time value Prisma serializes as a full ISO datetime
// (e.g. "1970-01-01T14:30:00.000Z"); extract the wall-clock HH:mm without
// going through Date() to avoid a timezone shift. Mirrors NapLogSection.fmtTime.
function fmtTime(t?: string | null): string {
  if (!t) return '';
  const m = t.match(/\d{2}:\d{2}/);
  return m ? m[0] : t;
}

const ToiletTraining: React.FC = () => {
  const { profile } = useAuth();
  const { locale, isLoading: localeLoading } = useTenantConfig();
  const tenantId = profile?.tenant_id;
  const queryClient = useQueryClient();
  const [selectedChild, setSelectedChild] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState('');
  React.useEffect(() => { if (!localeLoading && !selectedDate) setSelectedDate(tenantToday(locale.timezone)); }, [locale.timezone, localeLoading, selectedDate]);

  // useStudents returns the Student[] array directly (not a { students } envelope).
  const { data: studentsData, error: studentsError, refetch: refetchStudents } = useStudents({ status: 'active' });
  const children = studentsData || [];

  const { data: logs, isLoading, error: logsError, refetch: refetchLogs } = useQuery({
    queryKey: ['toilet-training-logs', tenantId, selectedChild, selectedDate],
    // Backend resolves the tenant from the JWT — these helpers take no tenantId.
    queryFn: () => fetchToiletTrainingLogs(selectedChild, selectedDate, selectedDate),
    enabled: !!selectedChild
  });

  const recordLogMutation = useMutation({
    mutationFn: (input: {
      student_id: string;
      log_date: string;
      log_time: string;
      type: string;
      event_type: 'potty_attempt' | 'success' | 'accident';
      initiated_by: 'child' | 'caregiver';
      notes?: string;
    }) => recordToiletTrainingLog(input),
    onSuccess: async () => {
      toast.success('Toilet training log recorded');
      await queryClient.invalidateQueries({ queryKey: ['toilet-training-logs'] });
    },
    onError: () => {
      toast.error('Failed to record log');
    }
  });

  const handleQuickLog = (eventType: 'potty_attempt' | 'success' | 'accident', initiatedBy: 'child' | 'caregiver') => {
    if (!selectedChild || !profile?.id) return;

    // RecordToiletLogDto requires log_time as an ISO-8601 datetime (@IsDateString)
    // and a `type` field alongside `event_type`. The recorder is derived
    // server-side from req.user.sub, so recorded_by is NOT sent.
    recordLogMutation.mutate({
      student_id: selectedChild,
      log_date: selectedDate,
      log_time: new Date().toISOString(),
      type: eventType,
      event_type: eventType,
      initiated_by: initiatedBy
    });
  };

  const stats = {
    totalAttempts: logs?.filter(l => l.event_type === 'potty_attempt').length || 0,
    successes: logs?.filter(l => l.event_type === 'success').length || 0,
    accidents: logs?.filter(l => l.event_type === 'accident').length || 0,
    childInitiated: logs?.filter(l => l.initiated_by === 'child').length || 0
  };

  const successRate = stats.totalAttempts + stats.successes > 0
    ? Math.round((stats.successes / (stats.totalAttempts + stats.successes)) * 100)
    : 0;

  const readError = studentsError || logsError;
  // INV-TRUTH-001: a failed roster/log read cannot become zero attempts or accidents.
  if (readError) return <ErrorState error={readError} retry={() => { void refetchStudents(); if (selectedChild) void refetchLogs(); }} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <ChildCareIcon sx={{ height: 32, width: 32, color: 'success.main' }} />
            Toilet Training Tracker
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Track and celebrate toilet training milestones
          </Box>
        </div>
      </Box>

      {/* Child Selection */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2 }}>
            <Box sx={{ flex: 1 }}>
              <Label>Select Child</Label>
              <Select value={selectedChild} onValueChange={setSelectedChild}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a child..." />
                </SelectTrigger>
                <SelectContent>
                  {children?.map(child => (
                    <SelectItem key={child.id} value={child.id}>
                      {child.first_name} {child.last_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ width: '200px' }}>
              <Label>Date</Label>
              <Input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            </Box>
          </Box>
        </CardContent>
      </Card>

      {selectedChild && (
        <>
          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Log</CardTitle>
              <CardDescription>Record a toilet training event quickly</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, 1fr)' }, gap: 2 }}>
                <Button
                  variant="outline"
                  sx={{ height: 96, display: 'flex', flexDirection: 'column', gap: 1, bgcolor: 'primary.light', borderColor: 'primary.light', '&:hover': { bgcolor: 'primary.main' } }}
                  onClick={() => handleQuickLog('potty_attempt', 'caregiver')}
                >
                  <AccessTimeIcon sx={{ height: 24, width: 24, color: 'primary.main' }} />
                  <Box component="span" sx={{ fontSize: '0.875rem' }}>Potty Attempt</Box>
                  <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Caregiver prompted</Box>
                </Button>
                <Button
                  variant="outline"
                  sx={{ height: 96, display: 'flex', flexDirection: 'column', gap: 1, bgcolor: 'success.light', borderColor: 'success.light', '&:hover': { bgcolor: 'success.main' } }}
                  onClick={() => handleQuickLog('success', 'child')}
                >
                  <CheckCircleIcon sx={{ height: 24, width: 24, color: 'success.main' }} />
                  <Box component="span" sx={{ fontSize: '0.875rem' }}>Success!</Box>
                  <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Child initiated</Box>
                </Button>
                <Button
                  variant="outline"
                  sx={{ height: 96, display: 'flex', flexDirection: 'column', gap: 1, bgcolor: 'success.light', borderColor: 'success.light', '&:hover': { bgcolor: 'success.main' } }}
                  onClick={() => handleQuickLog('success', 'caregiver')}
                >
                  <CheckCircleIcon sx={{ height: 24, width: 24, color: 'success.main' }} />
                  <Box component="span" sx={{ fontSize: '0.875rem' }}>Success!</Box>
                  <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Caregiver prompted</Box>
                </Button>
                <Button
                  variant="outline"
                  sx={{ height: 96, display: 'flex', flexDirection: 'column', gap: 1, bgcolor: 'warning.light', borderColor: 'warning.light', '&:hover': { bgcolor: 'warning.main' } }}
                  onClick={() => handleQuickLog('accident', 'child')}
                >
                  <ErrorIcon sx={{ height: 24, width: 24, color: 'warning.main' }} />
                  <Box component="span" sx={{ fontSize: '0.875rem' }}>Accident</Box>
                  <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>It happens!</Box>
                </Button>
              </Box>
            </CardContent>
          </Card>

          {/* Stats */}
          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Attempts</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.totalAttempts}</Box>
              </CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Successes</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{stats.successes}</Box>
              </CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Accidents</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{stats.accidents}</Box>
              </CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Success Rate</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{successRate}%</Box>
                <Box sx={{ mt: 1, height: '8px', bgcolor: 'gray.200', borderRadius: '9999px' }}>
                  <Box
                    sx={{ height: 8, bgcolor: 'success.main', borderRadius: '50%', transition: 'all 150ms', width: `${successRate}%` }}
                  />
                </Box>
              </CardContent>
            </Card>
          </Box>

          {/* Today's Log */}
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
                Today's Log
              </CardTitle>
              <CardDescription>{formatDbDate(selectedDate, 'EEEE, MMMM d, yyyy')}</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Box sx={{ textAlign: 'center', py: 4 }}>Loading...</Box>
              ) : logs?.length ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {logs.map((log) => (
                    <Box
                      key={log.id}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        p: 1.5,
                        borderRadius: '8px',
                        bgcolor:
                          log.event_type === 'success' ? 'success.light' :
                          log.event_type === 'accident' ? 'warning.light' : 'info.light',
                      }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Box component="span" sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{fmtTime(log.log_time)}</Box>
                        <Badge variant={
                          log.event_type === 'success' ? 'default' :
                          log.event_type === 'accident' ? 'destructive' : 'secondary'
                        }>
                          {log.event_type?.replace('_', ' ')}
                        </Badge>
                      </Box>
                      <Badge variant="outline">
                        {log.initiated_by === 'child' ? '👶 Child initiated' : '🧑‍🏫 Caregiver prompted'}
                      </Badge>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  No logs for this day yet
                </Box>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </Box>
  );
};

export default ToiletTraining;
