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
    return <Icon className="h-4 w-4" />;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <PaletteIcon className="h-8 w-8 text-purple-500" />
            Activity-Based Assessment
          </h1>
          <p className="text-muted-foreground">
            Assess learning through play and activities
          </p>
        </div>
        <Button onClick={() => setIsRecordDialogOpen(true)}>
          <AddIcon className="mr-2 h-4 w-4" />
          Record Activity
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Today's Activities</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.todayActivities || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">High Engagement</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats?.highEngagement || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Children Registered</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{children?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Assessments</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">{assessments?.length || 0}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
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
            </div>
            <Select value={selectedActivityType} onValueChange={setSelectedActivityType}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Activity type" />
              </SelectTrigger>
              <SelectContent>
                {activityTypes.map(type => (
                  <SelectItem key={type.value} value={type.value}>
                    <div className="flex items-center gap-2">
                      <type.icon className="h-4 w-4" />
                      {type.label}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Activity Cards */}
      {assessmentsLoading ? (
        <div className="text-center py-8">Loading assessments...</div>
      ) : assessments?.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            No activity assessments found. Click "Record Activity" to add one.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {assessments?.map((activity: ActivityAssessmentType) => (
            <Card key={activity.id} className="overflow-hidden">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    {getActivityIcon(activity.activity_type)}
                    <CardTitle className="text-lg">{activity.activity_name}</CardTitle>
                  </div>
                  <Badge className={getEngagementColor(activity.engagement_level)}>
                    {activity.engagement_level} engagement
                  </Badge>
                </div>
                <CardDescription>
                  {activity.student?.first_name} {activity.student?.last_name} • {format(new Date(activity.assessment_date), 'MMM d, yyyy')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {activity.skill_demonstrated?.length > 0 && (
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-1">Skills Demonstrated</p>
                      <div className="flex flex-wrap gap-1">
                        {activity.skill_demonstrated.map((skill: string) => (
                          <Badge key={skill} variant="secondary" className="text-xs">{skill}</Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  {activity.observations && (
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-1">Observations</p>
                      <p className="text-sm">{activity.observations}</p>
                    </div>
                  )}
                  <div className="flex gap-2 pt-2">
                    <Button variant="outline" size="sm" className="flex-1">
                      <CameraAltIcon className="h-4 w-4 mr-1" />
                      Add Photo
                    </Button>
                    <Button variant="outline" size="sm" className="flex-1">
                      Edit
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Record Activity Dialog */}
      <Dialog open={isRecordDialogOpen} onOpenChange={setIsRecordDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Record Activity Assessment</DialogTitle>
            <DialogDescription>
              Document a child's engagement and skills during an activity
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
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
            <div className="grid grid-cols-2 gap-4">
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
            </div>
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
          </div>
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
    </div>
  );
};

export default ActivityAssessment;
