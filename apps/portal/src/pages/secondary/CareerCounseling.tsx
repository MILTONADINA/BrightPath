import React, { useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ExploreIcon from "@mui/icons-material/Explore";
import FavoriteIcon from "@mui/icons-material/Favorite";
import GpsFixedIcon from "@mui/icons-material/GpsFixed";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import WorkIcon from "@mui/icons-material/Work";
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatDbDate } from '@/lib/db-calendar-date';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorState } from '@/components/shared/ErrorState';
import { EmptyState } from '@/components/shared/EmptyState';
import { type CareerAssessment } from '@/lib/api/institution';
import { backendApi } from '@/lib/backend-api';
import { CareerSessionDialog } from '@/components/secondary/CareerSessionDialog';
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";

// Hook to fetch all career counseling sessions
function useCareerSessions() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ['career-sessions', profile?.tenant_id],
    queryFn: async () => {
      const response = await backendApi.get<CareerAssessment[]>('/institution/secondary/career-assessments');
      return response.data;
    },
    enabled: !!profile?.tenant_id,
  });
}

// Hook to fetch career counseling stats
function useCareerCounselingStats() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ['career-counseling-stats', profile?.tenant_id],
    queryFn: async () => {
      const response = await backendApi.get<{
        totalSessions: number;
        studentsCounseled: number;
        assessmentsDone: number;
        pendingReviews: number;
        totalForm4Students: number;
      }>('/institution/secondary/career-assessments/stats');
      return response.data;
    },
    enabled: !!profile?.tenant_id,
  });
}

// Career clusters (static reference data)
const careerClusters = [
  { name: 'Science, Technology, Engineering & Math', code: 'STEM', icon: GpsFixedIcon, color: '#3b82f6',
    careers: ['Engineer', 'Scientist', 'IT Specialist', 'Data Analyst', 'Doctor'] },
  { name: 'Business, Finance & Marketing', code: 'BUSINESS', icon: WorkIcon, color: '#22c55e',
    careers: ['Accountant', 'Banker', 'Entrepreneur', 'Marketing Manager', 'Economist'] },
  { name: 'Arts, Media & Communications', code: 'ARTS', icon: FavoriteIcon, color: '#a855f7',
    careers: ['Journalist', 'Graphic Designer', 'Actor', 'Musician', 'Content Creator'] },
  { name: 'Health & Social Services', code: 'HEALTH', icon: PeopleIcon, color: '#ef4444',
    careers: ['Nurse', 'Psychologist', 'Social Worker', 'Pharmacist', 'Therapist'] },
  { name: 'Law, Public Safety & Government', code: 'LAW', icon: AssignmentTurnedInIcon, color: '#f97316',
    careers: ['Lawyer', 'Police Officer', 'Judge', 'Diplomat', 'Civil Servant'] },
  { name: 'Agriculture & Environment', code: 'AGRI', icon: ExploreIcon, color: '#10b981',
    careers: ['Farmer', 'Veterinarian', 'Environmentalist', 'Food Scientist', 'Forester'] },
];

const CareerCounseling: React.FC = () => {
  const queryClient = useQueryClient();
  const [isSessionDialogOpen, setIsSessionDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const { data: sessions, isLoading: sessionsLoading, error: sessionsError } = useCareerSessions();
  const { data: stats, isLoading: statsLoading, error: statsError } = useCareerCounselingStats();

  const isLoading = sessionsLoading || statsLoading;
  const dataError = sessionsError || statsError || (
    !isLoading && (!sessions || !stats)
      ? new Error('Career counseling data is unavailable.')
      : null
  );

  const filteredSessions = sessions?.filter(session =>
    searchTerm === '' ||
    session.counselor_notes?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    session.recommended_careers?.some(c => c.toLowerCase().includes(searchTerm.toLowerCase()))
  ) || [];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <ExploreIcon sx={{ height: 32, width: 32, color: 'warning.main' }} />
            Career Counseling
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>Career guidance and counseling for Form 4 students</Box>
        </div>
        <Button onClick={() => setIsSessionDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />New Session
        </Button>
      </Box>

      {isLoading && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
          <LoadingSpinner />
        </Box>
      )}

      {dataError && !isLoading && (
        <ErrorState error={dataError} title="Failed to load career counseling data"
          message="Please try again or contact support if the problem persists."
          retry={() => void Promise.all([
            queryClient.invalidateQueries({ queryKey: ['career-sessions'] }),
            queryClient.invalidateQueries({ queryKey: ['career-counseling-stats'] }),
          ])} />
      )}

      {!isLoading && !dataError && stats && sessions && (
        <>
          {/* Stats */}
          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Sessions</CardTitle></CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.totalSessions}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>This academic year</Box>
              </CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Students Counseled</CardTitle></CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>
                  {stats.studentsCounseled}
                </Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  of {stats.totalForm4Students} Form 4s
                </Box>
              </CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Assessments Done</CardTitle></CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{stats.assessmentsDone}</Box>
              </CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending Reviews</CardTitle></CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{stats.pendingReviews}</Box>
              </CardContent>
            </Card>
          </Box>

          <Tabs defaultValue="clusters">
            <TabsList>
              <TabsTrigger value="clusters">Career Clusters</TabsTrigger>
              <TabsTrigger value="sessions">Recent Sessions</TabsTrigger>
              <TabsTrigger value="resources">Resources</TabsTrigger>
            </TabsList>

            <TabsContent value="clusters" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Card>
                <CardHeader>
                  <CardTitle>Career Exploration Pathways</CardTitle>
                  <CardDescription>Help students discover career paths aligned with their interests and abilities</CardDescription>
                </CardHeader>
                <CardContent>
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', lg: 'repeat(3, 1fr)' }, gap: 2 }}>
                    {careerClusters.map((cluster) => (
                      <Box key={cluster.code} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', overflow: 'hidden', transition: 'box-shadow .2s', '&:hover': { boxShadow: 3 } }}>
                        <Box sx={{ bgcolor: cluster.color, p: 1.5, color: 'common.white' }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <cluster.icon sx={{ height: 20, width: 20 }} />
                            <Box component="span" sx={{ fontWeight: 700 }}>{cluster.code}</Box>
                          </Box>
                        </Box>
                        <Box sx={{ p: 2 }}>
                          <Box component="h3" sx={{ fontWeight: 500, fontSize: '0.875rem', mb: 1 }}>{cluster.name}</Box>
                          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                            {cluster.careers.slice(0, 3).map((career) => (
                              <Badge key={career} variant="secondary" sx={{ fontSize: '0.75rem' }}>{career}</Badge>
                            ))}
                            {cluster.careers.length > 3 && (
                              <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>+{cluster.careers.length - 3} more</Badge>
                            )}
                          </Box>
                        </Box>
                      </Box>
                    ))}
                  </Box>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="sessions" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ position: 'relative' }}>
                <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
                <Input placeholder="Search sessions..." value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)} sx={{ pl: 5 }} />
              </Box>
              <Card>
                <CardHeader>
                  <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <CalendarTodayIcon sx={{ height: 20, width: 20 }} />Recent Counseling Sessions
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {filteredSessions.length === 0 ? (
                    <EmptyState title="No Sessions Found"
                      description={searchTerm ? "No sessions match your search criteria." : "No counseling sessions have been recorded yet. Click 'New Session' to add one."} />
                  ) : (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      {filteredSessions.slice(0, 10).map((session) => (
                        <Box key={session.id} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                          <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                            <div>
                              <Box component="h3" sx={{ fontWeight: 700 }}>Student ID: {session.student_id.slice(0, 8)}...</Box>
                              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                {formatDbDate(session.assessment_date, 'MMMM d, yyyy')}
                              </Box>
                            </div>
                            <Badge variant="secondary">{session.assessment_type.replace('_', ' ')}</Badge>
                          </Box>
                          {session.counselor_notes && (
                            <Box component="p" sx={{ mt: 1, fontSize: '0.875rem' }}>{session.counselor_notes}</Box>
                          )}
                          {session.recommended_careers && session.recommended_careers.length > 0 && (
                            <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                              {session.recommended_careers.map((career) => (
                                <Badge key={career} variant="outline" sx={{ fontSize: '0.75rem' }}>{career}</Badge>
                              ))}
                            </Box>
                          )}
                          <Box sx={{ mt: 1.5, display: 'flex', gap: 1 }}>
                            <Button variant="outline" size="sm" disabled title="Session detail view coming soon" aria-label="View Details (coming soon)">View Details</Button>
                            <Button variant="ghost" size="sm" disabled title="Follow-up scheduling coming soon" aria-label="Schedule Follow-up (coming soon)">Schedule Follow-up</Button>
                          </Box>
                        </Box>
                      ))}
                    </Box>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="resources" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Card>
                <CardHeader><CardTitle>Career Counseling Resources</CardTitle></CardHeader>
                <CardContent>
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', md: 'repeat(2, 1fr)' }, gap: 2 }}>
                    {[
                      { title: 'University Admissions Guide', description: 'Complete guide to KUCCPS and university applications', type: 'PDF' },
                      { title: 'Career Interest Assessment', description: 'Online assessment tool for students', type: 'Tool' },
                      { title: 'Scholarship Database', description: 'Available scholarships for Kenyan students', type: 'Database' },
                      { title: 'TVET Programs Overview', description: 'Technical and vocational training options', type: 'PDF' },
                      { title: 'Study Abroad Guide', description: 'International university opportunities', type: 'PDF' },
                      { title: 'Entrepreneurship Toolkit', description: 'Resources for aspiring entrepreneurs', type: 'Tool' },
                    ].map((resource) => (
                      <Box key={resource.title} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px', display: 'flex', alignItems: 'flex-start', gap: 2 }}>
                        <Box sx={{ bgcolor: (t) => alpha(t.palette.primary.main, 0.1), width: '40px', height: '40px', borderRadius: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <AssignmentTurnedInIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                        </Box>
                        <Box sx={{ flex: 1 }}>
                          <Box component="h4" sx={{ fontWeight: 500 }}>{resource.title}</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{resource.description}</Box>
                          <Badge variant="outline" sx={{ mt: 1 }}>{resource.type}</Badge>
                        </Box>
                      </Box>
                    ))}
                  </Box>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}

      <CareerSessionDialog open={isSessionDialogOpen} onOpenChange={setIsSessionDialogOpen} />
    </Box>
  );
};

export default CareerCounseling;
