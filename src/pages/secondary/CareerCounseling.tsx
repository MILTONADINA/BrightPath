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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <ExploreIcon className="h-8 w-8 text-orange-500" />
            Career Counseling
          </h1>
          <p className="text-muted-foreground">
            Career guidance and counseling for Form 4 students
          </p>
        </div>
        <Button onClick={() => setIsSessionDialogOpen(true)}>
          <AddIcon className="mr-2 h-4 w-4" />
          New Session
        </Button>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <LoadingSpinner />
        </div>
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
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Total Sessions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.totalSessions || sessions?.length || 0}</div>
                <p className="text-xs text-muted-foreground">This academic year</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Students Counseled</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-600">
                  {stats?.studentsCounseled || new Set(sessions?.map(s => s.student_id)).size || 0}
                </div>
                <p className="text-xs text-muted-foreground">
                  of {stats?.totalForm4Students || 'N/A'} Form 4s
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Assessments Done</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">
                  {stats?.assessmentsDone || sessions?.length || 0}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Pending Reviews</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-yellow-600">
                  {stats?.pendingReviews || 0}
                </div>
              </CardContent>
            </Card>
          </div>

          <Tabs defaultValue="clusters">
            <TabsList>
              <TabsTrigger value="clusters">Career Clusters</TabsTrigger>
              <TabsTrigger value="sessions">Recent Sessions</TabsTrigger>
              <TabsTrigger value="resources">Resources</TabsTrigger>
            </TabsList>

            <TabsContent value="clusters" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Career Exploration Pathways</CardTitle>
                  <CardDescription>
                    Help students discover career paths aligned with their interests and abilities
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {careerClusters.map((cluster) => (
                      <div key={cluster.code} className="border rounded-lg overflow-hidden hover:shadow-md transition-shadow">
                        <div className={`${cluster.color} p-3 text-white`}>
                          <div className="flex items-center gap-2">
                            <cluster.icon className="h-5 w-5" />
                            <span className="font-bold">{cluster.code}</span>
                          </div>
                        </div>
                        <div className="p-4">
                          <h3 className="font-medium text-sm mb-2">{cluster.name}</h3>
                          <div className="flex flex-wrap gap-1">
                            {cluster.careers.slice(0, 3).map((career) => (
                              <Badge key={career} variant="secondary" className="text-xs">{career}</Badge>
                            ))}
                            {cluster.careers.length > 3 && (
                              <Badge variant="outline" className="text-xs">+{cluster.careers.length - 3} more</Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="sessions" className="space-y-4">
              <div className="relative">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search sessions..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CalendarTodayIcon className="h-5 w-5" />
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
                    <div className="space-y-4">
                      {filteredSessions.slice(0, 10).map((session) => (
                        <div key={session.id} className="p-4 border rounded-lg">
                          <div className="flex items-start justify-between">
                            <div>
                              <h3 className="font-bold">Student ID: {session.student_id.slice(0, 8)}...</h3>
                              <p className="text-sm text-muted-foreground">
                                {format(new Date(session.assessment_date), 'MMMM d, yyyy')}
                              </p>
                            </div>
                            <Badge variant="secondary">
                              {session.assessment_type.replace('_', ' ')}
                            </Badge>
                          </div>
                          {session.counselor_notes && (
                            <p className="mt-2 text-sm">{session.counselor_notes}</p>
                          )}
                          {session.recommended_careers && session.recommended_careers.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {session.recommended_careers.map((career) => (
                                <Badge key={career} variant="outline" className="text-xs">{career}</Badge>
                              ))}
                            </div>
                          )}
                          <div className="mt-3 flex gap-2">
                            <Button variant="outline" size="sm">View Details</Button>
                            <Button variant="ghost" size="sm">Schedule Follow-up</Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="resources" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Career Counseling Resources</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[
                      { title: 'University Admissions Guide', description: 'Complete guide to KUCCPS and university applications', type: 'PDF' },
                      { title: 'Career Interest Assessment', description: 'Online assessment tool for students', type: 'Tool' },
                      { title: 'Scholarship Database', description: 'Available scholarships for Kenyan students', type: 'Database' },
                      { title: 'TVET Programs Overview', description: 'Technical and vocational training options', type: 'PDF' },
                      { title: 'Study Abroad Guide', description: 'International university opportunities', type: 'PDF' },
                      { title: 'Entrepreneurship Toolkit', description: 'Resources for aspiring entrepreneurs', type: 'Tool' }
                    ].map((resource) => (
                      <div key={resource.title} className="p-4 border rounded-lg flex items-start gap-4">
                        <div className="w-10 h-10 rounded bg-primary/10 flex items-center justify-center">
                          <AssignmentTurnedInIcon className="h-5 w-5 text-primary" />
                        </div>
                        <div className="flex-1">
                          <h4 className="font-medium">{resource.title}</h4>
                          <p className="text-sm text-muted-foreground">{resource.description}</p>
                          <Badge variant="outline" className="mt-2">{resource.type}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}

      {/* New Session Dialog */}
      <Dialog open={isSessionDialogOpen} onOpenChange={setIsSessionDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>New Counseling Session</DialogTitle>
            <DialogDescription>
              Record a new career counseling session
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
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
          </div>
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
    </div>
  );
};

export default CareerCounseling;
