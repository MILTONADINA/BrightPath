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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { formatDbDate } from '@/lib/db-calendar-date';
import { tenantToday } from '@/lib/date/tenant-day';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorState } from '@/components/shared/ErrorState';
import { EmptyState } from '@/components/shared/EmptyState';
import { fetchUniversityApplications, createUniversityApplication, type UniversityApplication } from '@/lib/api/institution';
import ApplicationDialog from '@/components/secondary/ApplicationDialog';
import ApplicationDetailDialog from '@/components/secondary/ApplicationDetailDialog';
import { EMPTY_APPLICATION_FORM, type ApplicationFormData } from '@/components/secondary/ApplicationDialog.types';
import type { Student } from '@/lib/api/students';

import Box from "@mui/material/Box";

const STATUS_OPTIONS = [
  { value: 'all', label: 'All Status' },
  { value: 'drafting', label: 'Drafting' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'waitlisted', label: 'Waitlisted' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'enrolled', label: 'Enrolled' },
];

const UniversityApplications: React.FC = () => {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;
  const queryClient = useQueryClient();
  const { locale, isLoading: configLoading } = useTenantConfig();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [detailApplication, setDetailApplication] = useState<UniversityApplication | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [formData, setFormData] = useState<ApplicationFormData>(() => EMPTY_APPLICATION_FORM(''));

  const { data: studentsData, isLoading: studentsLoading, error: studentsError, refetch: refetchStudents } = useStudents({ status: 'active' });
  const students: Student[] = studentsData || [];

  const { data: applications, isLoading, error } = useQuery({
    queryKey: ['university-applications', tenantId, selectedStatus],
    queryFn: () => fetchUniversityApplications(
      undefined,
      selectedStatus === 'all' ? undefined : selectedStatus as UniversityApplication['status']
    ),
    enabled: !!tenantId
  });

  const createMutation = useMutation({
    mutationFn: (input: Parameters<typeof createUniversityApplication>[0]) =>
      createUniversityApplication(input),
    onSuccess: () => {
      toast.success('Application recorded successfully');
      setIsCreateDialogOpen(false);
      setFormData(EMPTY_APPLICATION_FORM(tenantToday(locale.timezone)));
      void queryClient.invalidateQueries({ queryKey: ['university-applications'] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to create application: ${error.message}`);
    },
  });

  const openCreateDialog = () => {
    // INV-TIME-001: university_applications.application_date is DATE; refresh
    // it from the tenant calendar on every new application.
    setFormData(EMPTY_APPLICATION_FORM(tenantToday(locale.timezone)));
    setIsCreateDialogOpen(true);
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
      status: 'drafting',
    });
  };

  const appList = applications || [];
  const stats = {
    total: appList.length,
    submitted: appList.filter(a => a.status === 'submitted').length,
    accepted: appList.filter(a => a.status === 'accepted').length,
    pending: appList.filter(a => ['drafting', 'submitted', 'under_review', 'waitlisted'].includes(a.status)).length,
  };

  const filteredApplications = appList.filter(app => {
    if (searchTerm === '') return true;
    const term = searchTerm.toLowerCase();
    return (
      app.university_name?.toLowerCase().includes(term) ||
      app.program_applied?.toLowerCase().includes(term) ||
      app.country?.toLowerCase().includes(term)
    );
  });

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
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <BusinessIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
            University Applications
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Track and manage Form 4 students' university applications
          </Box>
        </div>
        <Button onClick={openCreateDialog} disabled={configLoading}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          New Application
        </Button>
      </Box>

      {isLoading && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}><LoadingSpinner /></Box>
      )}

      {error && !isLoading && (
        <ErrorState error={error} title="Failed to load applications" message="Please try again or contact support."
          retry={() => { void queryClient.invalidateQueries({ queryKey: ['university-applications'] }); /* TanStack refetch/invalidate resolves instead of rejecting by default */ }} />
      )}

      {!isLoading && !error && (
        <>
          {/* Stats */}
          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
            <Card><CardHeader sx={{ pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Applications</CardTitle></CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.total}</Box></CardContent></Card>
            <Card><CardHeader sx={{ pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Submitted</CardTitle></CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{stats.submitted}</Box></CardContent></Card>
            <Card><CardHeader sx={{ pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Accepted</CardTitle></CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{stats.accepted}</Box></CardContent></Card>
            <Card><CardHeader sx={{ pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending Decision</CardTitle></CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{stats.pending}</Box></CardContent></Card>
          </Box>

          <Tabs defaultValue="all">
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="local">Local (Kenya)</TabsTrigger>
              <TabsTrigger value="international">International</TabsTrigger>
              <TabsTrigger value="kuccps">KUCCPS</TabsTrigger>
            </TabsList>

            <TabsContent value="all" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Card>
                <CardContent sx={{ pt: 3 }}>
                  <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2 }}>
                    <Box sx={{ flex: 1, position: 'relative' }}>
                      <SearchIcon sx={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
                      <Input placeholder="Search by university or program..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} sx={{ pl: 5 }} />
                    </Box>
                    <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                      <SelectTrigger sx={{ width: '180px' }}>
                        <FilterListIcon sx={{ height: 16, width: 16, mr: 1 }} />
                        <SelectValue placeholder="Filter by status" />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUS_OPTIONS.map(status => (
                          <SelectItem key={status.value} value={status.value}>{status.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Box>
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle>Applications</CardTitle></CardHeader>
                <CardContent>
                  {filteredApplications.length === 0 ? (
                    <EmptyState title="No Applications Found"
                      description={searchTerm || selectedStatus !== 'all'
                        ? "No applications match your filters. Try adjusting your search criteria."
                        : "No university applications have been recorded yet. Click 'New Application' to add one."} />
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Student</TableHead><TableHead>University</TableHead><TableHead>Program</TableHead>
                          <TableHead>Country</TableHead><TableHead>Status</TableHead><TableHead>Date</TableHead><TableHead>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredApplications.map((app) => (
                          <TableRow key={app.id}>
                            <TableCell sx={{ fontWeight: 500 }}>{getStudentName(app.student_id)}</TableCell>
                            <TableCell>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <BusinessIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />{app.university_name}
                              </Box>
                            </TableCell>
                            <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{app.program_applied}</TableCell>
                            <TableCell>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <PublicIcon sx={{ height: 12, width: 12 }} />{app.country}
                              </Box>
                            </TableCell>
                            <TableCell>{getStatusBadge(app.status)}</TableCell>
                            <TableCell>{formatDbDate(app.application_date, 'MMM d, yyyy')}</TableCell>
                            <TableCell><Button variant="ghost" size="sm" aria-label="View application details" onClick={() => setDetailApplication(app)}><DescriptionIcon sx={{ height: 16, width: 16 }} /></Button></TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="local">
              <Card><CardContent sx={{ pt: 3 }}>
                {appList.filter(a => a.country === 'Kenya').length === 0
                  ? <EmptyState title="No Kenyan Applications" description="No applications to Kenyan universities have been recorded yet." />
                  : <Box sx={{ textAlign: 'center', color: 'text.secondary' }}>{appList.filter(a => a.country === 'Kenya').length} Kenyan university applications</Box>}
              </CardContent></Card>
            </TabsContent>

            <TabsContent value="international">
              <Card><CardContent sx={{ pt: 3 }}>
                {appList.filter(a => a.country !== 'Kenya').length === 0
                  ? <EmptyState title="No International Applications" description="No applications to international universities have been recorded yet." />
                  : <Box sx={{ textAlign: 'center', color: 'text.secondary' }}>{appList.filter(a => a.country !== 'Kenya').length} international university applications</Box>}
              </CardContent></Card>
            </TabsContent>

            <TabsContent value="kuccps">
              <Card><CardContent sx={{ pt: 3, textAlign: 'center', color: 'text.secondary' }}>KUCCPS placement and application tracking</CardContent></Card>
            </TabsContent>
          </Tabs>
        </>
      )}

      <ApplicationDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        formData={formData}
        onFormChange={setFormData}
        onSubmit={handleSubmit}
        isPending={createMutation.isPending || configLoading}
        students={students}
        studentsLoading={studentsLoading}
        studentsError={studentsError} onRetryStudents={() => { void refetchStudents(); }}
      />

      <ApplicationDetailDialog
        open={detailApplication !== null}
        onOpenChange={(open) => { if (!open) setDetailApplication(null); }}
        application={detailApplication}
        studentName={detailApplication ? getStudentName(detailApplication.student_id) : ''}
      />
    </Box>
  );
};

export default UniversityApplications;
