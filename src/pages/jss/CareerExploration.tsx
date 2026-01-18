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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <ExploreIcon className="h-8 w-8 text-indigo-500" />
            Career Exploration
          </h1>
          <p className="text-muted-foreground">
            Discover career pathways aligned with CBC system
          </p>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <AddIcon className="mr-2 h-4 w-4" />
          Schedule Activity
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Activities</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activities?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Upcoming</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{upcomingActivities?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Career Clusters</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">{careerClusters.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {activities?.filter(a => a.is_completed).length || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Career Clusters */}
      <Card>
        <CardHeader>
          <CardTitle>Career Clusters</CardTitle>
          <CardDescription>Explore different career pathways</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {careerClusters.map((cluster) => (
              <div key={cluster.id} className="text-center p-4 border rounded-lg hover:border-primary transition-colors cursor-pointer">
                <div className={`w-12 h-12 mx-auto rounded-full ${cluster.color} flex items-center justify-center mb-2`}>
                  <cluster.icon className="h-6 w-6 text-white" />
                </div>
                <p className="text-sm font-medium">{cluster.name}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="activities">
        <TabsList>
          <TabsTrigger value="activities">
            <CalendarTodayIcon className="h-4 w-4 mr-2" />
            Activities
          </TabsTrigger>
          <TabsTrigger value="upcoming">
            <PeopleIcon className="h-4 w-4 mr-2" />
            Upcoming
          </TabsTrigger>
        </TabsList>

        <TabsContent value="activities" className="space-y-4">
          {isLoading ? (
            <div className="text-center py-8">Loading activities...</div>
          ) : activities?.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No activities scheduled yet. Create one to get started.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {activities?.map((activity) => (
                <Card key={activity.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div>
                        <Badge variant="outline" className="mb-2">
                          {activityTypes.find(t => t.value === activity.activity_type)?.label}
                        </Badge>
                        <CardTitle className="text-lg">{activity.title}</CardTitle>
                      </div>
                      <Badge variant={activity.is_completed ? 'default' : 'secondary'}>
                        {activity.is_completed ? 'Completed' : 'Scheduled'}
                      </Badge>
                    </div>
                    <CardDescription>
                      {format(new Date(activity.date), 'EEEE, MMMM d, yyyy')}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {activity.description && (
                      <p className="text-sm text-muted-foreground mb-3">{activity.description}</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {activity.career_cluster && (
                        <Badge variant="secondary">{activity.career_cluster}</Badge>
                      )}
                      {activity.facilitator && (
                        <Badge variant="outline">By: {activity.facilitator}</Badge>
                      )}
                      {activity.max_participants && (
                        <Badge variant="outline">Max: {activity.max_participants}</Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="upcoming" className="space-y-4">
          {upcomingActivities?.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No upcoming activities scheduled.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {upcomingActivities?.map((activity) => (
                <Card key={activity.id}>
                  <CardContent className="py-4 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="text-center">
                        <div className="text-2xl font-bold">{format(new Date(activity.date), 'd')}</div>
                        <div className="text-sm text-muted-foreground">{format(new Date(activity.date), 'MMM')}</div>
                      </div>
                      <div>
                        <h4 className="font-medium">{activity.title}</h4>
                        <p className="text-sm text-muted-foreground">{activity.career_cluster}</p>
                      </div>
                    </div>
                    <Button variant="outline" size="sm">View Details</Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Create Activity Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Schedule Career Activity</DialogTitle>
            <DialogDescription>
              Create a new career exploration activity for students
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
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
            </div>
            <div>
              <Label>Activity Title</Label>
              <Input 
                placeholder="e.g., Hospital Visit for Health Sciences"
                value={newActivity.title}
                onChange={(e) => setNewActivity(prev => ({ ...prev, title: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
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
            </div>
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
          </div>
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
    </div>
  );
};

export default CareerExploration;
