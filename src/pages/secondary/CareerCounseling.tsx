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
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useStudents } from '@/hooks/queries/useStudents';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorState } from '@/components/shared/ErrorState';
import { EmptyState } from '@/components/shared/EmptyState';
import { 
  createCareerAssessment,
  type CareerAssessment 
} from '@/lib/api/institution';
import { backendApi } from '@/lib/backend-api';
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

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

const CareerCounseling: React.FC = () => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [isSessionDialogOpen, setIsSessionDialogOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<string>('');
  const [selectedType, setSelectedType] = useState<string>('');
  const [sessionDate, setSessionDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [sessionNotes, setSessionNotes] = useState('');
  const [recommendedCareers, setRecommendedCareers] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Fetch data
  const { data: studentsData, isLoading: studentsLoading } = useStudents(profile?.tenant_id || '');
  const students = studentsData || [];
  
  const { data: sessions, isLoading: sessionsLoading, error: sessionsError } = useCareerSessions();
  const { data: stats, isLoading: statsLoading } = useCareerCounselingStats();

  // Create session mutation
  const createSessionMutation = useMutation({
    mutationFn: async (input: {
      student_id: string;
      assessment_date: string;
      assessment_type: 'interest_inventory' | 'aptitude_test' | 'personality_assessment' | 'counselor_session';
      counselor_notes?: string;
      recommended_careers?: string[];
      conducted_by: string;
    }) => createCareerAssessment(input),
    onSuccess: () => {
      toast.success('Counseling session recorded successfully');
      queryClient.invalidateQueries({ queryKey: ['career-sessions'] });
      queryClient.invalidateQueries({ queryKey: ['career-counseling-stats'] });
      setIsSessionDialogOpen(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast.error(`Failed to record session: ${error.message}`);
    },
  });

  const resetForm = () => {
    setSelectedStudent('');
    setSelectedType('');
    setSessionDate(format(new Date(), 'yyyy-MM-dd'));
    setSessionNotes('');
    setRecommendedCareers('');
  };

  const handleSubmitSession = () => {
    if (!selectedStudent || !selectedType || !profile?.id) {
      toast.error('Please fill in all required fields');
      return;
    }

    createSessionMutation.mutate({
      student_id: selectedStudent,
      assessment_date: sessionDate,
      assessment_type: selectedType as 'interest_inventory' | 'aptitude_test' | 'personality_assessment' | 'counselor_session',
      counselor_notes: sessionNotes || undefined,
      recommended_careers: recommendedCareers ? recommendedCareers.split(',').map(c => c.trim()) : undefined,
      conducted_by: profile.id,
    });
  };

  // Career clusters (static reference data)
  const careerClusters = [
    { 
      name: 'Science, Technology, Engineering & Math', 
      code: 'STEM',
      icon: GpsFixedIcon,
      color: 'bg-blue-500',
      careers: ['Engineer', 'Scientist', 'IT Specialist', 'Data Analyst', 'Doctor']
    },
    { 
      name: 'Business, Finance & Marketing', 
      code: 'BUSINESS',
      icon: WorkIcon,
      color: 'bg-green-500',
      careers: ['Accountant', 'Banker', 'Entrepreneur', 'Marketing Manager', 'Economist']
    },
    { 
      name: 'Arts, Media & Communications', 
      code: 'ARTS',
      icon: FavoriteIcon,
      color: 'bg-purple-500',
      careers: ['Journalist', 'Graphic Designer', 'Actor', 'Musician', 'Content Creator']
    },
    { 
      name: 'Health & Social Services', 
      code: 'HEALTH',
      icon: PeopleIcon,
      color: 'bg-red-500',
      careers: ['Nurse', 'Psychologist', 'Social Worker', 'Pharmacist', 'Therapist']
    },
    { 
      name: 'Law, Public Safety & Government', 
      code: 'LAW',
      icon: AssignmentTurnedInIcon,
      color: 'bg-orange-500',
      careers: ['Lawyer', 'Police Officer', 'Judge', 'Diplomat', 'Civil Servant']
    },
    { 
      name: 'Agriculture & Environment', 
      code: 'AGRI',
      icon: ExploreIcon,
      color: 'bg-emerald-500',
      careers: ['Farmer', 'Veterinarian', 'Environmentalist', 'Food Scientist', 'Forester']
    }
  ];

  // Assessment types
  const assessmentTypes = [
    { value: 'interest_inventory', label: 'Interest Inventory' },
    { value: 'aptitude_test', label: 'Aptitude Test' },
    { value: 'personality_assessment', label: 'Personality Assessment' },
    { value: 'counselor_session', label: 'Counselor Session' }
  ];

  const isLoading = sessionsLoading || statsLoading;

  // Filter sessions based on search term
  const filteredSessions = sessions?.filter(session => 
    searchTerm === '' || 
    session.counselor_notes?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    session.recommended_careers?.some(c => c.toLowerCase().includes(searchTerm.toLowerCase()))
  ) || [];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ flexDirection: { md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } ,  display: 'flex', flexDirection: 'column' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <ExploreIcon sx={{ height: 32, width: 32, color: 'warning.main' }} />
            Career Counseling
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Career guidance and counseling for Form 4 students
          </Box>
        </div>
        <Button onClick={() => setIsSessionDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          New Session
        </Button>
      </Box>

      {/* Loading State */}
      {isLoading && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
          <LoadingSpinner />
        </Box>
      )}

      {/* Error State */}
      {sessionsError && !isLoading && (
        <ErrorState
          error={sessionsError}
          title="Failed to load career counseling data"
          message="Please try again or contact support if the problem persists."
          retry={() => queryClient.invalidateQueries({ queryKey: ['career-sessions'] })}
        />
      )}

      {/* Main Content */}
      {!isLoading && !sessionsError && (
        <>
          {/* Stats */}
          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Sessions</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.totalSessions || sessions?.length || 0}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>This academic year</Box>
              </CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Students Counseled</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>
                  {stats?.studentsCounseled || new Set(sessions?.map(s => s.student_id)).size || 0}
                </Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  of {stats?.totalForm4Students || 'N/A'} Form 4s
                </Box>
              </CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Assessments Done</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
                  {stats?.assessmentsDone || sessions?.length || 0}
                </Box>
              </CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending Reviews</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>
                  {stats?.pendingReviews || 0}
                </Box>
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
                  <CardDescription>
                    Help students discover career paths aligned with their interests and abilities
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(1, minmax(0, 1fr))', gap: 2 }}>
                    {careerClusters.map((cluster) => (
                      <Box key={cluster.code} className="hover:shadow-md transition-shadow" sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', overflow: 'hidden' }}>
                        <div className={`${cluster.color} p-3 text-white`}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <cluster.icon sx={{ height: 20, width: 20 }} />
                            <Box component="span" sx={{ fontWeight: 700 }}>{cluster.code}</Box>
                          </Box>
                        </div>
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
                <SearchIcon className="top-1/2 -translate-y-1/2" sx={{ position: 'absolute', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
                <Input
                  placeholder="Search sessions..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  sx={{ pl: 5 }}
                />
              </Box>

              <Card>
                <CardHeader>
                  <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
                    Recent Counseling Sessions
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {filteredSessions.length === 0 ? (
                    <EmptyState
                      title="No Sessions Found"
                      description={searchTerm ? "No sessions match your search criteria." : "No counseling sessions have been recorded yet. Click 'New Session' to add one."}
                    />
                  ) : (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      {filteredSessions.slice(0, 10).map((session) => (
                        <Box key={session.id} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                          <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                            <div>
                              <Box component="h3" sx={{ fontWeight: 700 }}>Student ID: {session.student_id.slice(0, 8)}...</Box>
                              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                {format(new Date(session.assessment_date), 'MMMM d, yyyy')}
                              </Box>
                            </div>
                            <Badge variant="secondary">
                              {session.assessment_type.replace('_', ' ')}
                            </Badge>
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
                            <Button variant="outline" size="sm">View Details</Button>
                            <Button variant="ghost" size="sm">Schedule Follow-up</Button>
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
                <CardHeader>
                  <CardTitle>Career Counseling Resources</CardTitle>
                </CardHeader>
                <CardContent>
                  <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(1, minmax(0, 1fr))', gap: 2 }}>
                    {[
                      { title: 'University Admissions Guide', description: 'Complete guide to KUCCPS and university applications', type: 'PDF' },
                      { title: 'Career Interest Assessment', description: 'Online assessment tool for students', type: 'Tool' },
                      { title: 'Scholarship Database', description: 'Available scholarships for Kenyan students', type: 'Database' },
                      { title: 'TVET Programs Overview', description: 'Technical and vocational training options', type: 'PDF' },
                      { title: 'Study Abroad Guide', description: 'International university opportunities', type: 'PDF' },
                      { title: 'Entrepreneurship Toolkit', description: 'Resources for aspiring entrepreneurs', type: 'Tool' }
                    ].map((resource) => (
                      <Box key={resource.title} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px', display: 'flex', alignItems: 'flex-start', gap: 2 }}>
                        <Box className="bg-primary/10" sx={{ width: '40px', height: '40px', borderRadius: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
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

      {/* New Session Dialog */}
      <Dialog open={isSessionDialogOpen} onOpenChange={setIsSessionDialogOpen}>
        <DialogContent sx={{ maxWidth: 'lg' }}>
          <DialogHeader>
            <DialogTitle>New Counseling Session</DialogTitle>
            <DialogDescription>
              Record a new career counseling session
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div>
              <Label>Student *</Label>
              <Select value={selectedStudent} onValueChange={setSelectedStudent}>
                <SelectTrigger>
                  <SelectValue placeholder="Select student" />
                </SelectTrigger>
                <SelectContent>
                  {studentsLoading ? (
                    <SelectItem value="" disabled>Loading...</SelectItem>
                  ) : students.length === 0 ? (
                    <SelectItem value="" disabled>No students found</SelectItem>
                  ) : (
                    students.map(student => (
                      <SelectItem key={student.id} value={student.id}>
                        {student.firstName} {student.lastName}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Session Type *</Label>
              <Select value={selectedType} onValueChange={setSelectedType}>
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {assessmentTypes.map(type => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Session Date</Label>
              <Input 
                type="date" 
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
              />
            </div>
            <div>
              <Label>Notes & Outcomes</Label>
              <Textarea 
                placeholder="Summary of discussion, recommendations, and action items..."
                rows={4}
                value={sessionNotes}
                onChange={(e) => setSessionNotes(e.target.value)}
              />
            </div>
            <div>
              <Label>Recommended Careers (comma separated)</Label>
              <Input 
                placeholder="e.g., Engineer, Architect, Data Scientist"
                value={recommendedCareers}
                onChange={(e) => setRecommendedCareers(e.target.value)}
              />
            </div>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsSessionDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleSubmitSession}
              disabled={createSessionMutation.isPending}
            >
              {createSessionMutation.isPending ? 'Saving...' : 'Save Session'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default CareerCounseling;
