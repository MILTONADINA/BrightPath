import React, { useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import BalanceIcon from "@mui/icons-material/Balance";
import BuildIcon from "@mui/icons-material/Build";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DesktopWindowsIcon from "@mui/icons-material/DesktopWindows";
import ExploreIcon from "@mui/icons-material/Explore";
import FavoriteIcon from "@mui/icons-material/Favorite";
import MedicalServicesIcon from "@mui/icons-material/MedicalServices";
import PeopleIcon from "@mui/icons-material/People";
import WorkIcon from "@mui/icons-material/Work";
import { ErrorState } from "@/components/shared/ErrorState";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { format } from 'date-fns';
import {
  fetchCareerExplorationActivities,
  createCareerExplorationActivity,
  fetchStudentCareerInterests,
  recordStudentCareerInterest,
  type CareerExplorationActivity
} from '@/lib/api/institution';
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

const CareerExploration: React.FC = () => {
  const { profile, error: authError } = useAuth();
  const tenantId = profile?.tenant_id;
  const queryClient = useQueryClient();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  
  // Form state
  const [newActivity, setNewActivity] = useState({
    activity_type: '' as CareerExplorationActivity['activity_type'],
    title: '',
    description: '',
    career_cluster: '',
    date: new Date().toISOString().split('T')[0],
    facilitator: '',
    max_participants: 30
  });

  // Career clusters aligned with CBC
  const careerClusters = [
    { id: 'health', name: 'Health Sciences', icon: MedicalServicesIcon, color: 'bg-red-500' },
    { id: 'engineering', name: 'Engineering & Technology', icon: BuildIcon, color: 'bg-blue-500' },
    { id: 'business', name: 'Business & Finance', icon: WorkIcon, color: 'bg-green-500' },
    { id: 'arts', name: 'Arts & Creative', icon: FavoriteIcon, color: 'bg-purple-500' },
    { id: 'law', name: 'Law & Government', icon: BalanceIcon, color: 'bg-yellow-500' },
    { id: 'it', name: 'Information Technology', icon: DesktopWindowsIcon, color: 'bg-cyan-500' }
  ];

  const activityTypes = [
    { value: 'interest_survey', label: 'Interest Survey' },
    { value: 'career_talk', label: 'Career Talk' },
    { value: 'site_visit', label: 'Site Visit' },
    { value: 'job_shadowing', label: 'Job Shadowing' },
    { value: 'skills_workshop', label: 'Skills Workshop' },
    { value: 'mentorship', label: 'Mentorship' }
  ];

  // Fetch activities using service layer
  const { data: activities, isLoading, error: activitiesError } = useQuery({
    queryKey: ['career-activities', tenantId],
    queryFn: () => fetchCareerExplorationActivities(tenantId!),
    enabled: !!tenantId
  });

  // Fetch upcoming activities
  const { data: upcomingActivities, error: upcomingActivitiesError } = useQuery({
    queryKey: ['career-activities-upcoming', tenantId],
    queryFn: () => fetchCareerExplorationActivities(tenantId!, true),
    enabled: !!tenantId
  });

  // Create activity mutation
  const createMutation = useMutation({
    mutationFn: () => createCareerExplorationActivity(tenantId!, {
      activity_type: newActivity.activity_type,
      title: newActivity.title,
      description: newActivity.description,
      career_cluster: newActivity.career_cluster,
      date: newActivity.date,
      facilitator: newActivity.facilitator,
      max_participants: newActivity.max_participants,
      is_completed: false,
      created_by: profile?.id
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['career-activities'] });
      toast.success('Activity created successfully');
      setIsCreateDialogOpen(false);
      setNewActivity({
        activity_type: '' as CareerExplorationActivity['activity_type'],
        title: '',
        description: '',
        career_cluster: '',
        date: new Date().toISOString().split('T')[0],
        facilitator: '',
        max_participants: 30
      });
    },
    onError: () => {
      toast.error('Failed to create activity');
    }
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ flexDirection: { md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } ,  display: 'flex', flexDirection: 'column' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <ExploreIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
            Career Exploration
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Discover career pathways aligned with CBC system
          </Box>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Schedule Activity
        </Button>
      </Box>

      {/* Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Activities</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{activities?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Upcoming</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{upcomingActivities?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Career Clusters</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{careerClusters.length}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {activities?.filter(a => a.is_completed).length || 0}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Career Clusters */}
      <Card>
        <CardHeader>
          <CardTitle>Career Clusters</CardTitle>
          <CardDescription>Explore different career pathways</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ gridTemplateColumns: { lg: 'repeat(6, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            {careerClusters.map((cluster) => (
              <Box key={cluster.id} sx={{ transition: 'color 150ms, background-color 150ms', textAlign: 'center', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px', cursor: 'pointer', '&:hover': { borderColor: 'primary.main' } }}>
                <div className={`w-12 h-12 mx-auto rounded-full ${cluster.color} flex items-center justify-center mb-2`}>
                  <cluster.icon sx={{ height: 24, width: 24, color: 'common.white' }} />
                </div>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{cluster.name}</Box>
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>

      <Tabs defaultValue="activities">
        <TabsList>
          <TabsTrigger value="activities">
            <CalendarTodayIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Activities
          </TabsTrigger>
          <TabsTrigger value="upcoming">
            <PeopleIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Upcoming
          </TabsTrigger>
        </TabsList>

        <TabsContent value="activities" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {isLoading ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>Loading activities...</Box>
          ) : activities?.length === 0 ? (
            <Card>
              <CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
                No activities scheduled yet. Create one to get started.
              </CardContent>
            </Card>
          ) : (
            <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
              {activities?.map((activity) => (
                <Card key={activity.id}>
                  <CardHeader sx={{ pb: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                      <div>
                        <Badge variant="outline" sx={{ mb: 1 }}>
                          {activityTypes.find(t => t.value === activity.activity_type)?.label}
                        </Badge>
                        <CardTitle sx={{ fontSize: '1.125rem' }}>{activity.title}</CardTitle>
                      </div>
                      <Badge variant={activity.is_completed ? 'default' : 'secondary'}>
                        {activity.is_completed ? 'Completed' : 'Scheduled'}
                      </Badge>
                    </Box>
                    <CardDescription>
                      {format(new Date(activity.date), 'EEEE, MMMM d, yyyy')}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {activity.description && (
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1.5 }}>{activity.description}</Box>
                    )}
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                      {activity.career_cluster && (
                        <Badge variant="secondary">{activity.career_cluster}</Badge>
                      )}
                      {activity.facilitator && (
                        <Badge variant="outline">By: {activity.facilitator}</Badge>
                      )}
                      {activity.max_participants && (
                        <Badge variant="outline">Max: {activity.max_participants}</Badge>
                      )}
                    </Box>
                  </CardContent>
                </Card>
              ))}
            </Box>
          )}
        </TabsContent>

        <TabsContent value="upcoming" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {upcomingActivities?.length === 0 ? (
            <Card>
              <CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
                No upcoming activities scheduled.
              </CardContent>
            </Card>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {upcomingActivities?.map((activity) => (
                <Card key={activity.id}>
                  <CardContent sx={{ py: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Box sx={{ textAlign: 'center' }}>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{format(new Date(activity.date), 'd')}</Box>
                        <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{format(new Date(activity.date), 'MMM')}</Box>
                      </Box>
                      <div>
                        <Box component="h4" sx={{ fontWeight: 500 }}>{activity.title}</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{activity.career_cluster}</Box>
                      </div>
                    </Box>
                    <Button variant="outline" size="sm">View Details</Button>
                  </CardContent>
                </Card>
              ))}
            </Box>
          )}
        </TabsContent>
      </Tabs>

      {/* Create Activity Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent sx={{ maxWidth: 'lg' }}>
          <DialogHeader>
            <DialogTitle>Schedule Career Activity</DialogTitle>
            <DialogDescription>
              Create a new career exploration activity for students
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <div>
                <Label>Activity Type</Label>
                <Select value={newActivity.activity_type} onValueChange={(v) => setNewActivity(prev => ({ ...prev, activity_type: v as CareerExplorationActivity['activity_type'] }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {activityTypes.map(type => (
                      <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Career Cluster</Label>
                <Select value={newActivity.career_cluster} onValueChange={(v) => setNewActivity(prev => ({ ...prev, career_cluster: v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select cluster" />
                  </SelectTrigger>
                  <SelectContent>
                    {careerClusters.map(cluster => (
                      <SelectItem key={cluster.id} value={cluster.name}>{cluster.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </Box>
            <div>
              <Label>Activity Title</Label>
              <Input 
                placeholder="e.g., Hospital Visit for Health Sciences"
                value={newActivity.title}
                onChange={(e) => setNewActivity(prev => ({ ...prev, title: e.target.value }))}
              />
            </div>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <div>
                <Label>Date</Label>
                <Input 
                  type="date"
                  value={newActivity.date}
                  onChange={(e) => setNewActivity(prev => ({ ...prev, date: e.target.value }))}
                />
              </div>
              <div>
                <Label>Max Participants</Label>
                <Input 
                  type="number"
                  value={newActivity.max_participants}
                  onChange={(e) => setNewActivity(prev => ({ ...prev, max_participants: Number(e.target.value) }))}
                />
              </div>
            </Box>
            <div>
              <Label>Facilitator</Label>
              <Input 
                placeholder="Name of facilitator or organization"
                value={newActivity.facilitator}
                onChange={(e) => setNewActivity(prev => ({ ...prev, facilitator: e.target.value }))}
              />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea 
                placeholder="Describe the activity..."
                rows={3}
                value={newActivity.description}
                onChange={(e) => setNewActivity(prev => ({ ...prev, description: e.target.value }))}
              />
            </div>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleCreate}
              disabled={!newActivity.activity_type || !newActivity.title || createMutation.isPending}
            >
              {createMutation.isPending ? 'Creating...' : 'Schedule Activity'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default CareerExploration;
