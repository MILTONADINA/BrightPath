import React, { useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import CameraAltIcon from "@mui/icons-material/CameraAlt";
import PaletteIcon from "@mui/icons-material/Palette";
import PeopleIcon from "@mui/icons-material/People";
import TimelineIcon from "@mui/icons-material/Timeline";

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { format } from 'date-fns';
import {
  fetchActivityAssessments,
  createActivityAssessment,
  getActivityAssessmentStats,
  fetchActiveStudents,
  type ActivityAssessment as ActivityAssessmentType
} from '@/lib/api/institution';
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

const ActivityAssessment: React.FC = () => {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;
  const queryClient = useQueryClient();
  const [selectedChild, setSelectedChild] = useState<string>('all');
  const [isRecordDialogOpen, setIsRecordDialogOpen] = useState(false);
  const [selectedActivityType, setSelectedActivityType] = useState<string>('all');
  
  // Form state for new assessment
  const [newAssessment, setNewAssessment] = useState({
    student_id: '',
    activity_type: '' as ActivityAssessmentType['activity_type'],
    activity_name: '',
    engagement_level: '' as ActivityAssessmentType['engagement_level'],
    skill_demonstrated: '',
    observations: ''
  });

  // Fetch children using service layer
  const { data: children, error: childrenError } = useQuery({
    queryKey: ['preprimary-children', tenantId],
    queryFn: () => fetchActiveStudents(tenantId!),
    enabled: !!tenantId
  });

  // Fetch activity assessments using service layer
  const { data: assessments, isLoading: assessmentsLoading, error: assessmentsError } = useQuery({
    queryKey: ['activity-assessments', tenantId, selectedChild, selectedActivityType],
    queryFn: () => fetchActivityAssessments(tenantId!, {
      studentId: selectedChild !== 'all' ? selectedChild : undefined,
      activityType: selectedActivityType !== 'all' ? selectedActivityType as ActivityAssessmentType['activity_type'] : undefined
    }),
    enabled: !!tenantId
  });

  // Fetch stats using service layer
  const { data: stats, error: statsError } = useQuery({
    queryKey: ['activity-assessment-stats', tenantId],
    queryFn: () => getActivityAssessmentStats(tenantId!),
    enabled: !!tenantId
  });

  // Create assessment mutation
  const createMutation = useMutation({
    mutationFn: () => createActivityAssessment({
      student_id: newAssessment.student_id,
      activity_type: newAssessment.activity_type,
      activity_name: newAssessment.activity_name,
      engagement_level: newAssessment.engagement_level,
      skill_demonstrated: newAssessment.skill_demonstrated.split(',').map(s => s.trim()).filter(Boolean),
      observations: newAssessment.observations,
      assessment_date: new Date().toISOString().split('T')[0],
      assessed_by: profile?.id || ''
    }),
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

  // Activity types
  const activityTypes = [
    { value: 'all', label: 'All Activities', icon: AutoAwesomeIcon },
    { value: 'play', label: 'Play-Based', icon: PeopleIcon },
    { value: 'art', label: 'Art & Craft', icon: PaletteIcon },
    { value: 'music', label: 'Music & Movement', icon: Music },
    { value: 'sensory', label: 'Sensory Play', icon: TimelineIcon },
    { value: 'social', label: 'Social Skills', icon: PeopleIcon },
    { value: 'cognitive', label: 'Cognitive', icon: AutoAwesomeIcon },
    { value: 'language', label: 'Language', icon: TimelineIcon }
  ];

  const getEngagementColor = (level: string) => {
    switch (level) {
      case 'high': return 'bg-green-100 text-green-800';
      case 'moderate': return 'bg-yellow-100 text-yellow-800';
      case 'low': return 'bg-orange-100 text-orange-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getActivityIcon = (type: string) => {
    const activity = activityTypes.find(a => a.value === type);
    const Icon = activity?.icon || Sparkles;
    return <Icon sx={{ height: 16, width: 16 }} />;
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ flexDirection: { md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } ,  display: 'flex', flexDirection: 'column' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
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
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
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
          <Box sx={{ flexDirection: { md: 'row' } ,  display: 'flex', flexDirection: 'column', gap: 2 }}>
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

      {/* Activity Cards */}
      {assessmentsLoading ? (
        <Box sx={{ textAlign: 'center', py: 4 }}>Loading assessments...</Box>
      ) : assessments?.length === 0 ? (
        <Card>
          <CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
            No activity assessments found. Click "Record Activity" to add one.
          </CardContent>
        </Card>
      ) : (
        <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(1, minmax(0, 1fr))', gap: 2 }}>
          {assessments?.map((activity: ActivityAssessmentType) => (
            <Card key={activity.id} sx={{ overflow: 'hidden' }}>
              <CardHeader sx={{ pb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {getActivityIcon(activity.activity_type)}
                    <CardTitle sx={{ fontSize: '1.125rem' }}>{activity.activity_name}</CardTitle>
                  </Box>
                  <Badge className={getEngagementColor(activity.engagement_level)}>
                    {activity.engagement_level} engagement
                  </Badge>
                </Box>
                <CardDescription>
                  {activity.student?.first_name} {activity.student?.last_name} • {format(new Date(activity.assessment_date), 'MMM d, yyyy')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {activity.skill_demonstrated?.length > 0 && (
                    <div>
                      <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', mb: 0.5 }}>Skills Demonstrated</Box>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                        {activity.skill_demonstrated.map((skill: string) => (
                          <Badge key={skill} variant="secondary" sx={{ fontSize: '0.75rem' }}>{skill}</Badge>
                        ))}
                      </Box>
                    </div>
                  )}
                  {activity.observations && (
                    <div>
                      <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', mb: 0.5 }}>Observations</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem' }}>{activity.observations}</Box>
                    </div>
                  )}
                  <Box sx={{ display: 'flex', gap: 1, pt: 1 }}>
                    <Button variant="outline" size="sm" sx={{ flex: 1 }}>
                      <CameraAltIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                      Add Photo
                    </Button>
                    <Button variant="outline" size="sm" sx={{ flex: 1 }}>
                      Edit
                    </Button>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          ))}
        </Box>
      )}

      {/* Record Activity Dialog */}
      <Dialog open={isRecordDialogOpen} onOpenChange={setIsRecordDialogOpen}>
        <DialogContent sx={{ maxWidth: 'lg' }}>
          <DialogHeader>
            <DialogTitle>Record Activity Assessment</DialogTitle>
            <DialogDescription>
              Document a child's engagement and skills during an activity
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div>
              <Label>Child</Label>
              <Select value={newAssessment.student_id} onValueChange={(v) => setNewAssessment(prev => ({ ...prev, student_id: v }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Select child" />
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
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <div>
                <Label>Activity Type</Label>
                <Select value={newAssessment.activity_type} onValueChange={(v) => setNewAssessment(prev => ({ ...prev, activity_type: v as ActivityAssessmentType['activity_type'] }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {activityTypes.filter(t => t.value !== 'all').map(type => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Engagement Level</Label>
                <Select value={newAssessment.engagement_level} onValueChange={(v) => setNewAssessment(prev => ({ ...prev, engagement_level: v as ActivityAssessmentType['engagement_level'] }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select level" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="moderate">Moderate</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="disengaged">Disengaged</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </Box>
            <div>
              <Label>Activity Name</Label>
              <Input 
                placeholder="e.g., Building Block Tower"
                value={newAssessment.activity_name}
                onChange={(e) => setNewAssessment(prev => ({ ...prev, activity_name: e.target.value }))}
              />
            </div>
            <div>
              <Label>Skills Observed (comma separated)</Label>
              <Input 
                placeholder="e.g., Problem Solving, Fine Motor"
                value={newAssessment.skill_demonstrated}
                onChange={(e) => setNewAssessment(prev => ({ ...prev, skill_demonstrated: e.target.value }))}
              />
            </div>
            <div>
              <Label>Observations</Label>
              <Textarea 
                placeholder="Describe what the child did, said, or demonstrated..."
                rows={3}
                value={newAssessment.observations}
                onChange={(e) => setNewAssessment(prev => ({ ...prev, observations: e.target.value }))}
              />
            </div>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsRecordDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={() => createMutation.mutate()}
              disabled={!newAssessment.student_id || !newAssessment.activity_type || !newAssessment.activity_name || createMutation.isPending}
            >
              {createMutation.isPending ? 'Saving...' : 'Save Assessment'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default ActivityAssessment;
