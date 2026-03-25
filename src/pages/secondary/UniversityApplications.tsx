import React, { useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import BusinessIcon from "@mui/icons-material/Business";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import FilterListIcon from "@mui/icons-material/FilterList";
import PublicIcon from "@mui/icons-material/Public";
import SearchIcon from "@mui/icons-material/Search";
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useStudents } from '@/hooks/queries/useStudents';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorState } from '@/components/shared/ErrorState';
import { EmptyState } from '@/components/shared/EmptyState';
import { 
  fetchUniversityApplications, 
  createUniversityApplication, 
  type UniversityApplication 
} from '@/lib/api/institution';
import type { Student } from '@/types/models';
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

const UniversityApplications: React.FC = () => {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;
  const queryClient = useQueryClient();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Form state for dialog
  const [formData, setFormData] = useState({
    studentId: '',
    universityName: '',
    country: '',
    applicationDate: format(new Date(), 'yyyy-MM-dd'),
    programApplied: '',
    applicationRef: '',
  });

  // Fetch students
  const { data: studentsData, isLoading: studentsLoading } = useStudents({ status: 'active' });
  const students: Student[] = studentsData || [];

  // Fetch applications
  const { data: applications, isLoading, error: applicationsError } = useQuery({
    queryKey: ['university-applications', tenantId, selectedStatus],
    queryFn: () => fetchUniversityApplications(
      undefined, 
      selectedStatus === 'all' ? undefined : selectedStatus as UniversityApplication['status']
    ),
    enabled: !!tenantId
  });

  // Create application mutation
  const createMutation = useMutation({
    mutationFn: (input: Parameters<typeof createUniversityApplication>[0]) => 
      createUniversityApplication(input),
    onSuccess: () => {
      toast.success('Application recorded successfully');
      queryClient.invalidateQueries({ queryKey: ['university-applications'] });
      setIsCreateDialogOpen(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast.error(`Failed to create application: ${error.message}`);
    },
  });

  const resetForm = () => {
    setFormData({
      studentId: '',
      universityName: '',
      country: '',
      applicationDate: format(new Date(), 'yyyy-MM-dd'),
      programApplied: '',
      applicationRef: '',
    });
  };

  const handleSubmit = () => {
    if (!formData.studentId || !formData.universityName || !formData.country || !formData.programApplied) {
      toast.error('Please fill in all required fields');
      return;
    }

    createMutation.mutate({
      student_id: formData.studentId,
      university_name: formData.universityName,
      country: formData.country,
      program_applied: formData.programApplied,
      application_date: formData.applicationDate,
      application_ref: formData.applicationRef || undefined,
      status: 'drafting',
    });
  };

  // Status options
  const statusOptions = [
    { value: 'all', label: 'All Status' },
    { value: 'drafting', label: 'Drafting', color: 'bg-gray-500' },
    { value: 'submitted', label: 'Submitted', color: 'bg-blue-500' },
    { value: 'under_review', label: 'Under Review', color: 'bg-yellow-500' },
    { value: 'accepted', label: 'Accepted', color: 'bg-green-500' },
    { value: 'waitlisted', label: 'Waitlisted', color: 'bg-orange-500' },
    { value: 'rejected', label: 'Rejected', color: 'bg-red-500' },
    { value: 'enrolled', label: 'Enrolled', color: 'bg-purple-500' }
  ];

  const countryOptions = [
    { value: 'Kenya', label: 'Kenya' },
    { value: 'Uganda', label: 'Uganda' },
    { value: 'Tanzania', label: 'Tanzania' },
    { value: 'Rwanda', label: 'Rwanda' },
    { value: 'South Africa', label: 'South Africa' },
    { value: 'United Kingdom', label: 'United Kingdom' },
    { value: 'United States', label: 'United States' },
    { value: 'Canada', label: 'Canada' },
    { value: 'Australia', label: 'Australia' },
    { value: 'Germany', label: 'Germany' },
  ];

  // Compute stats from actual data
  const appList = applications || [];
  const stats = {
    total: appList.length,
    submitted: appList.filter(a => a.status === 'submitted').length,
    accepted: appList.filter(a => a.status === 'accepted').length,
    pending: appList.filter(a => ['drafting', 'submitted', 'under_review', 'waitlisted'].includes(a.status)).length
  };

  // Filter applications
  const filteredApplications = appList.filter(app => {
    if (searchTerm === '') return true;
    const term = searchTerm.toLowerCase();
    return (
      app.university_name?.toLowerCase().includes(term) ||
      app.program_applied?.toLowerCase().includes(term) ||
      app.country?.toLowerCase().includes(term)
    );
  });

  // Get student name by ID
  const getStudentName = (studentId: string) => {
    const student = students.find((s: Student) => s.id === studentId);
    return student ? `${student.first_name} ${student.last_name}` : `Student ${studentId.slice(0, 8)}...`;
  };

  const getStatusBadge = (status: string) => {
    const variant = status === 'accepted' || status === 'enrolled' ? 'default' :
                   status === 'rejected' ? 'destructive' : 'secondary';
    return (
      <Badge variant={variant}>
        {status === 'accepted' && <CheckCircleIcon sx={{ mr: 0.5, height: 12, width: 12 }} />}
        {status === 'rejected' && <CancelIcon sx={{ mr: 0.5, height: 12, width: 12 }} />}
        {status.replace('_', ' ')}
      </Badge>
    );
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ flexDirection: { md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } ,  display: 'flex', flexDirection: 'column' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <BusinessIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
            University Applications
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Track and manage Form 4 students' university applications
          </Box>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          New Application
        </Button>
      </Box>

      {/* Loading State */}
      {isLoading && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
          <LoadingSpinner />
        </Box>
      )}

      {/* Error State */}
      {error && !isLoading && (
        <ErrorState
          error={error}
          title="Failed to load applications"
          message="Please try again or contact support."
          retry={() => queryClient.invalidateQueries({ queryKey: ['university-applications'] })}
        />
      )}

      {/* Main Content */}
      {!isLoading && !error && (
        <>
          {/* Stats */}
          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Applications</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.total}</Box>
              </CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Submitted</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{stats.submitted}</Box>
              </CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Accepted</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{stats.accepted}</Box>
              </CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending Decision</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{stats.pending}</Box>
              </CardContent>
            </Card>
          </Box>

          {/* Tabs */}
          <Tabs defaultValue="all">
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="local">Local (Kenya)</TabsTrigger>
              <TabsTrigger value="international">International</TabsTrigger>
              <TabsTrigger value="kuccps">KUCCPS</TabsTrigger>
            </TabsList>

            <TabsContent value="all" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {/* Filters */}
              <Card>
                <CardContent sx={{ pt: 3 }}>
                  <Box sx={{ flexDirection: { md: 'row' } ,  display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ flex: 1, position: 'relative' }}>
                      <SearchIcon className="top-1/2 -translate-y-1/2" sx={{ position: 'absolute', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
                      <Input
                        placeholder="Search by university or program..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        sx={{ pl: 5 }}
                      />
                    </Box>
                    <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                      <SelectTrigger sx={{ width: '180px' }}>
                        <FilterListIcon sx={{ height: 16, width: 16, mr: 1 }} />
                        <SelectValue placeholder="Filter by status" />
                      </SelectTrigger>
                      <SelectContent>
                        {statusOptions.map(status => (
                          <SelectItem key={status.value} value={status.value}>
                            {status.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Box>
                </CardContent>
              </Card>

              {/* Applications Table */}
              <Card>
                <CardHeader>
                  <CardTitle>Applications</CardTitle>
                </CardHeader>
                <CardContent>
                  {filteredApplications.length === 0 ? (
                    <EmptyState
                      title="No Applications Found"
                      description={searchTerm || selectedStatus !== 'all' 
                        ? "No applications match your filters. Try adjusting your search criteria."
                        : "No university applications have been recorded yet. Click 'New Application' to add one."
                      }
                    />
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Student</TableHead>
                          <TableHead>University</TableHead>
                          <TableHead>Program</TableHead>
                          <TableHead>Country</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Date</TableHead>
                          <TableHead>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredApplications.map((app) => (
                          <TableRow key={app.id}>
                            <TableCell sx={{ fontWeight: 500 }}>
                              {getStudentName(app.student_id)}
                            </TableCell>
                            <TableCell>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <BusinessIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                                {app.university_name}
                              </Box>
                            </TableCell>
                            <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{app.program_applied}</TableCell>
                            <TableCell>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <PublicIcon sx={{ height: 12, width: 12 }} />
                                {app.country}
                              </Box>
                            </TableCell>
                            <TableCell>{getStatusBadge(app.status)}</TableCell>
                            <TableCell>{format(new Date(app.application_date), 'MMM d, yyyy')}</TableCell>
                            <TableCell>
                              <Button variant="ghost" size="sm">
                                <DescriptionIcon sx={{ height: 16, width: 16 }} />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="local">
              <Card>
                <CardContent sx={{ pt: 3 }}>
                  {appList.filter(a => a.country === 'Kenya').length === 0 ? (
                    <EmptyState
                      title="No Kenyan Applications"
                      description="No applications to Kenyan universities have been recorded yet."
                    />
                  ) : (
                    <Box sx={{ textAlign: 'center', color: 'text.secondary' }}>
                      {appList.filter(a => a.country === 'Kenya').length} Kenyan university applications
                    </Box>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="international">
              <Card>
                <CardContent sx={{ pt: 3 }}>
                  {appList.filter(a => a.country !== 'Kenya').length === 0 ? (
                    <EmptyState
                      title="No International Applications"
                      description="No applications to international universities have been recorded yet."
                    />
                  ) : (
                    <Box sx={{ textAlign: 'center', color: 'text.secondary' }}>
                      {appList.filter(a => a.country !== 'Kenya').length} international university applications
                    </Box>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="kuccps">
              <Card>
                <CardContent sx={{ pt: 3, textAlign: 'center', color: 'text.secondary' }}>
                  KUCCPS placement and application tracking
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}

      {/* Create Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent sx={{ maxWidth: 'lg' }}>
          <DialogHeader>
            <DialogTitle>New University Application</DialogTitle>
            <DialogDescription>
              Record a new university application for a student
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div>
              <Label>Student *</Label>
              <Select 
                value={formData.studentId} 
                onValueChange={(v) => setFormData(prev => ({ ...prev, studentId: v }))}
              >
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
                        {student.first_name} {student.last_name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>University Name *</Label>
              <Input 
                placeholder="e.g., University of Nairobi" 
                value={formData.universityName}
                onChange={(e) => setFormData(prev => ({ ...prev, universityName: e.target.value }))}
              />
            </div>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <div>
                <Label>Country *</Label>
                <Select 
                  value={formData.country}
                  onValueChange={(v) => setFormData(prev => ({ ...prev, country: v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select country" />
                  </SelectTrigger>
                  <SelectContent>
                    {countryOptions.map(country => (
                      <SelectItem key={country.value} value={country.value}>
                        {country.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Application Date</Label>
                <Input 
                  type="date" 
                  value={formData.applicationDate}
                  onChange={(e) => setFormData(prev => ({ ...prev, applicationDate: e.target.value }))}
                />
              </div>
            </Box>
            <div>
              <Label>Program Applied For *</Label>
              <Input 
                placeholder="e.g., Bachelor of Science in Computer Science" 
                value={formData.programApplied}
                onChange={(e) => setFormData(prev => ({ ...prev, programApplied: e.target.value }))}
              />
            </div>
            <div>
              <Label>Application Reference (optional)</Label>
              <Input 
                placeholder="e.g., APP-2026-001234" 
                value={formData.applicationRef}
                onChange={(e) => setFormData(prev => ({ ...prev, applicationRef: e.target.value }))}
              />
            </div>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleSubmit}
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? 'Saving...' : 'Save Application'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default UniversityApplications;
