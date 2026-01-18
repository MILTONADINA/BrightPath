import React, { useState } from 'react';
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ChildCareIcon from "@mui/icons-material/ChildCare";
import ErrorIcon from "@mui/icons-material/Error";
import SearchIcon from "@mui/icons-material/Search";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { ErrorState } from "@/components/shared/ErrorState";
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useStudents } from '@/hooks/queries/useStudents';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { fetchToiletTrainingLogs, recordToiletTrainingLog } from '@/lib/api/institution';
import { useTranslation } from "react-i18next";

const ToiletTraining: React.FC = () => {
  const { profile, error: authError } = useAuth();
  const tenantId = profile?.tenant_id;
  const queryClient = useQueryClient();
  const [selectedChild, setSelectedChild] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));

  // Use existing hook instead of inline query
  const { data: studentsData, error: studentsDataError } = useStudents({ status: 'active' });
  const children = studentsData?.students || [];

  // Fetch toilet training logs
  const { data: logs, isLoading, error: logsError } = useQuery({
    queryKey: ['toilet-training-logs', tenantId, selectedChild, selectedDate],
    queryFn: () => fetchToiletTrainingLogs(tenantId!, selectedChild, selectedDate, selectedDate),
    enabled: !!tenantId && !!selectedChild
  });

  // Record log mutation
  const recordLogMutation = useMutation({
    mutationFn: (input: {
      student_id: string;
      log_date: string;
      log_time: string;
      event_type: 'potty_attempt' | 'success' | 'accident';
      initiated_by: 'child' | 'caregiver';
      notes?: string;
      recorded_by: string;
    }) => recordToiletTrainingLog(tenantId!, input),
    onSuccess: () => {
      toast.success('Toilet training log recorded');
      queryClient.invalidateQueries({ queryKey: ['toilet-training-logs'] });
    },
    onError: () => {
      toast.error('Failed to record log');
    }
  });

  // Quick log handler
  const handleQuickLog = (eventType: 'potty_attempt' | 'success' | 'accident', initiatedBy: 'child' | 'caregiver') => {
    if (!selectedChild || !profile?.id) return;
    
    recordLogMutation.mutate({
      student_id: selectedChild,
      log_date: selectedDate,
      log_time: format(new Date(), 'HH:mm'),
      event_type: eventType,
      initiated_by: initiatedBy,
      recorded_by: profile.id
    });
  };

  // Calculate stats
  const stats = {
    totalAttempts: logs?.filter(l => l.event_type === 'potty_attempt').length || 0,
    successes: logs?.filter(l => l.event_type === 'success').length || 0,
    accidents: logs?.filter(l => l.event_type === 'accident').length || 0,
    childInitiated: logs?.filter(l => l.initiated_by === 'child').length || 0
  };

  const successRate = stats.totalAttempts + stats.successes > 0 
    ? Math.round((stats.successes / (stats.totalAttempts + stats.successes)) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <ChildCareIcon className="h-8 w-8 text-green-500" />
            Toilet Training Tracker
          </h1>
          <p className="text-muted-foreground">
            Track and celebrate toilet training milestones
          </p>
        </div>
      </div>

      {/* Child Selection */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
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
            </div>
            <div className="w-[200px]">
              <Label>Date</Label>
              <Input 
                type="date" 
                value={selectedDate} 
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            </div>
          </div>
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
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Button 
                  variant="outline" 
                  className="h-24 flex flex-col gap-2 bg-blue-50 hover:bg-blue-100 border-blue-200"
                  onClick={() => handleQuickLog('potty_attempt', 'caregiver')}
                >
                  <AccessTimeIcon className="h-6 w-6 text-blue-600" />
                  <span className="text-sm">Potty Attempt</span>
                  <span className="text-xs text-muted-foreground">Caregiver prompted</span>
                </Button>
                <Button 
                  variant="outline" 
                  className="h-24 flex flex-col gap-2 bg-green-50 hover:bg-green-100 border-green-200"
                  onClick={() => handleQuickLog('success', 'child')}
                >
                  <CheckCircleIcon className="h-6 w-6 text-green-600" />
                  <span className="text-sm">Success!</span>
                  <span className="text-xs text-muted-foreground">Child initiated</span>
                </Button>
                <Button 
                  variant="outline" 
                  className="h-24 flex flex-col gap-2 bg-green-50 hover:bg-green-100 border-green-200"
                  onClick={() => handleQuickLog('success', 'caregiver')}
                >
                  <CheckCircleIcon className="h-6 w-6 text-green-600" />
                  <span className="text-sm">Success!</span>
                  <span className="text-xs text-muted-foreground">Caregiver prompted</span>
                </Button>
                <Button 
                  variant="outline" 
                  className="h-24 flex flex-col gap-2 bg-orange-50 hover:bg-orange-100 border-orange-200"
                  onClick={() => handleQuickLog('accident', 'child')}
                >
                  <ErrorIcon className="h-6 w-6 text-orange-600" />
                  <span className="text-sm">Accident</span>
                  <span className="text-xs text-muted-foreground">It happens!</span>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Stats */}
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Total Attempts</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalAttempts}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Successes</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">{stats.successes}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Accidents</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-orange-600">{stats.accidents}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{successRate}%</div>
                <div className="mt-2 h-2 bg-gray-200 rounded-full">
                  <div 
                    className="h-2 bg-green-500 rounded-full transition-all" 
                    style={{ width: `${successRate}%` }}
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Today's Log */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarTodayIcon className="h-5 w-5" />
                Today's Log
              </CardTitle>
              <CardDescription>{format(new Date(selectedDate), 'EEEE, MMMM d, yyyy')}</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="text-center py-8">Loading...</div>
              ) : logs?.length ? (
                <div className="space-y-3">
                  {logs.map((log) => (
                    <div 
                      key={log.id} 
                      className={`flex items-center justify-between p-3 rounded-lg ${
                        log.event_type === 'success' ? 'bg-green-50' :
                        log.event_type === 'accident' ? 'bg-orange-50' : 'bg-blue-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-sm">{log.log_time}</span>
                        <Badge variant={
                          log.event_type === 'success' ? 'default' :
                          log.event_type === 'accident' ? 'destructive' : 'secondary'
                        }>
                          {log.event_type.replace('_', ' ')}
                        </Badge>
                      </div>
                      <Badge variant="outline">
                        {log.initiated_by === 'child' ? '👶 Child initiated' : '🧑‍🏫 Caregiver prompted'}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  No logs for this day yet
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
};

export default ToiletTraining;
