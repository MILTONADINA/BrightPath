import React, { useMemo, useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import PaletteIcon from "@mui/icons-material/Palette";
import PeopleIcon from "@mui/icons-material/People";
import TimelineIcon from "@mui/icons-material/Timeline";

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { tenantToday } from '@/lib/date/tenant-day';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import {
  fetchActivityAssessments,
  createActivityAssessment,
  getActivityAssessmentStats,
  fetchActiveStudents,
  type ActivityAssessment as ActivityAssessmentType
} from '@/lib/api/institution';

import Box from "@mui/material/Box";
import { RecordActivityDialog } from './RecordActivityDialog';
import { ActivityCards } from './ActivityCards';
import { ErrorState } from '@/components/shared/ErrorState';

const activityTypes = [
  { value: 'all', label: 'All Activities', icon: AutoAwesomeIcon },
  { value: 'play', label: 'Play-Based', icon: PeopleIcon },
  { value: 'art', label: 'Art & Craft', icon: PaletteIcon },
  { value: 'music', label: 'Music & Movement', icon: TimelineIcon },
  { value: 'sensory', label: 'Sensory Play', icon: TimelineIcon },
  { value: 'social', label: 'Social Skills', icon: PeopleIcon },
  { value: 'cognitive', label: 'Cognitive', icon: AutoAwesomeIcon },
  { value: 'language', label: 'Language', icon: TimelineIcon }
];

const ActivityAssessment: React.FC = () => {
  const { profile } = useAuth();
  const { locale, isLoading: configLoading } = useTenantConfig();
  const tenantId = profile?.tenant_id;
  const queryClient = useQueryClient();
  const [selectedChild, setSelectedChild] = useState<string>('all');
  const [isRecordDialogOpen, setIsRecordDialogOpen] = useState(false);
  const [selectedActivityType, setSelectedActivityType] = useState<string>('all');

  const [newAssessment, setNewAssessment] = useState({
    student_id: '',
    activity_type: '' as ActivityAssessmentType['activity_type'],
    activity_name: '',
    engagement_level: '' as ActivityAssessmentType['engagement_level'],
    skill_demonstrated: '',
    observations: ''
  });

  const { data: children, error: childrenError, refetch: refetchChildren } = useQuery({
    queryKey: ['preprimary-children', tenantId],
    queryFn: () => fetchActiveStudents(),
    enabled: !!tenantId
  });

  const { data: assessments, isLoading: assessmentsLoading, error: assessmentsError, refetch: refetchAssessments } = useQuery({
    queryKey: ['activity-assessments', tenantId, selectedChild],
    queryFn: () =>
      fetchActivityAssessments(selectedChild !== 'all' ? selectedChild : undefined),
    enabled: !!tenantId
  });

  // The backend assessments route has no activity_type query param, so scope the
  // type filter on the client instead of leaving a dead dropdown.
  const visibleAssessments = useMemo(
    () =>
      selectedActivityType === 'all'
        ? assessments
        : assessments?.filter(a => a.activity_type === selectedActivityType),
    [assessments, selectedActivityType]
  );

  const { data: stats, error: statsError, refetch: refetchStats } = useQuery({
    queryKey: ['activity-assessment-stats', tenantId],
    queryFn: () => getActivityAssessmentStats(tenantId!),
    enabled: !!tenantId
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      if (configLoading) throw new Error('School timezone is still loading');
      return createActivityAssessment({
      student_id: newAssessment.student_id,
      activity_type: newAssessment.activity_type,
      activity_name: newAssessment.activity_name,
      // Omit engagement_level when unselected: '' fails backend @IsIn (@IsOptional
      // only skips undefined/null), so send undefined rather than an empty string.
      ...(newAssessment.engagement_level
        ? { engagement_level: newAssessment.engagement_level }
        : {}),
      skill_demonstrated: newAssessment.skill_demonstrated.split(',').map(s => s.trim()).filter(Boolean),
      observations: newAssessment.observations,
      // INV-TIME-001: activity_assessments.assessment_date is @db.Date; UTC's
      // day can differ from the tenant's day around local midnight.
      assessment_date: tenantToday(locale.timezone)
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['activity-assessments'] });
      queryClient.invalidateQueries({ queryKey: ['activity-assessment-stats'] });
      toast.success('Activity assessment recorded successfully');
      setIsRecordDialogOpen(false);
      setNewAssessment({
        student_id: '',
        activity_type: '' as ActivityAssessmentType['activity_type'],
        activity_name: '',
        engagement_level: '' as ActivityAssessmentType['engagement_level'],
        skill_demonstrated: '',
        observations: ''
      });
    },
    onError: () => {
      toast.error('Failed to record assessment');
    }
  });

  const readError = childrenError || assessmentsError || statsError;
  // INV-TRUTH-001: failed assessment reads are unavailable, not zero children or observations.
  if (readError) return <ErrorState error={readError} retry={() => { void Promise.all([refetchChildren(), refetchAssessments(), refetchStats()]); }} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <PaletteIcon sx={{ height: 32, width: 32, color: 'secondary.main' }} />
            Activity-Based Assessment
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Assess learning through play and activities
          </Box>
        </div>
        <Button onClick={() => setIsRecordDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Record Activity
        </Button>
      </Box>

      {/* Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Today's Activities</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.todayActivities || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>High Engagement</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{stats?.highEngagement || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Children Registered</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{children?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Assessments</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{assessments?.length || 0}</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Filters */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2 }}>
            <Box sx={{ flex: 1 }}>
              <Select value={selectedChild} onValueChange={setSelectedChild}>
                <SelectTrigger>
                  <SelectValue placeholder="Filter by child..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Children</SelectItem>
                  {children?.map(child => (
                    <SelectItem key={child.id} value={child.id}>
                      {child.first_name} {child.last_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
            <Select value={selectedActivityType} onValueChange={setSelectedActivityType}>
              <SelectTrigger sx={{ width: '200px' }}>
                <SelectValue placeholder="Activity type" />
              </SelectTrigger>
              <SelectContent>
                {activityTypes.map(type => (
                  <SelectItem key={type.value} value={type.value}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <type.icon sx={{ height: 16, width: 16 }} />
                      {type.label}
                    </Box>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </CardContent>
      </Card>

      <ActivityCards assessments={visibleAssessments} isLoading={assessmentsLoading} />

      <RecordActivityDialog
        open={isRecordDialogOpen}
        onOpenChange={setIsRecordDialogOpen}
        children={children}
        activityTypes={activityTypes}
        newAssessment={newAssessment}
        setNewAssessment={setNewAssessment}
        onSave={() => createMutation.mutate()}
        isPending={createMutation.isPending || configLoading}
      />
    </Box>
  );
};

export default ActivityAssessment;
