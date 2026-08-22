import React, { useMemo, useState } from 'react';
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
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CreateActivityDialog, type ActivityFormData } from './CreateActivityDialog';
import { toast } from 'sonner';
import { dbDateLabel, formatDbDate } from '@/lib/db-calendar-date';
import { tenantToday } from '@/lib/date/tenant-day';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { fetchCareerExplorationActivities, createCareerExplorationActivity, type CareerExplorationActivity } from '@/lib/api/institution';
import Box from "@mui/material/Box";

const CareerExploration: React.FC = () => {
  const { profile } = useAuth();
  const { locale, isLoading: localeLoading } = useTenantConfig();
  const today = tenantToday(locale.timezone);
  const tenantId = profile?.tenant_id;
  const queryClient = useQueryClient();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  
  // Form state
  const [newActivity, setNewActivity] = useState<ActivityFormData>({
    activity_type: '' as CareerExplorationActivity['activity_type'],
    title: '',
    description: '',
    career_cluster: '',
    date: '',
    facilitator: '',
    max_participants: 30
  });
  React.useEffect(() => { if (!localeLoading && !newActivity.date) setNewActivity(value => ({ ...value, date: today })); }, [localeLoading, newActivity.date, today]);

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
  const { data: activities, isLoading } = useQuery({
    queryKey: ['career-activities', tenantId],
    queryFn: () => fetchCareerExplorationActivities(tenantId!),
    enabled: !!tenantId
  });

  // Derive upcoming activities client-side. The backend ignores the `upcoming`
  // flag, so a second request returned the full list (past events shown as
  // upcoming). INV-TIME-001: compare @db.Date labels against the tenant's day;
  // parsing them as instants made the viewer's zone decide which list they enter.
  const upcomingActivities = useMemo(() => {
    if (!activities) return undefined;
    return activities.filter(a => (dbDateLabel(a.date) ?? '') >= today);
  }, [activities, today]);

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
        date: today,
        facilitator: '',
        max_participants: 30
      });
    },
    onError: () => {
      toast.error('Failed to create activity');
    }
  });

  const handleCreate = () => createMutation.mutate();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } }}>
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
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(6, 1fr)' }, gap: 2 }}>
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
                      {formatDbDate(activity.date, 'EEEE, MMMM d, yyyy')}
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
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatDbDate(activity.date, 'd')}</Box>
                        <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{formatDbDate(activity.date, 'MMM')}</Box>
                      </Box>
                      <div>
                        <Box component="h4" sx={{ fontWeight: 500 }}>{activity.title}</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{activity.career_cluster}</Box>
                      </div>
                    </Box>
                    <Button variant="outline" size="sm" disabled title="Activity details coming soon" aria-label="View Details (coming soon)">View Details</Button>
                  </CardContent>
                </Card>
              ))}
            </Box>
          )}
        </TabsContent>
      </Tabs>

      {/* Create Activity Dialog */}
      <CreateActivityDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        newActivity={newActivity}
        setNewActivity={setNewActivity}
        activityTypes={activityTypes}
        careerClusters={careerClusters}
        onSubmit={handleCreate}
        isPending={createMutation.isPending}
      />
    </Box>
  );
};

export default CareerExploration;
