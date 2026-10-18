import React, { useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";

import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import FilterListIcon from "@mui/icons-material/FilterList";

import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useClasses } from '@/hooks/useClasses';
import { useSubjects } from '@/hooks/useSubjectCatalog';
import { useTerms } from '@/hooks/useAdmin';
import { useCATs, useCreateTeacherAssessment } from '@/hooks/useTeacher';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { formatDbDate } from '@/lib/db-calendar-date';
import { tenantToday } from '@/lib/date/tenant-day';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorState } from '@/components/shared/ErrorState';

import Box from "@mui/material/Box";
import { CreateCATDialog } from "./CreateCATDialog";

const CATManagement: React.FC = () => {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;
  const queryClient = useQueryClient();
  const { locale, isLoading: configLoading } = useTenantConfig();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedTerm, setSelectedTerm] = useState<string>('all');

  // Form state for dialog
  const [formData, setFormData] = useState({
    name: '',
    classId: '',
    subjectId: '',
    assessmentDate: '',
    maxScore: '30',
  });

  // Use existing hooks instead of inline queries
  const { classes } = useClasses();
  const { data: subjects } = useSubjects();
  const { data: terms } = useTerms(tenantId ?? undefined);

  // Fetch CATs (Continuous Assessment Tests)
  const { data: cats, isLoading, error, } = useCATs(
    tenantId ?? undefined,
    selectedClass === 'all' ? undefined : selectedClass,
    selectedTerm === 'all' ? undefined : selectedTerm,
  );

  // Create mutation
  const createMutation = useCreateTeacherAssessment();

  // Stats calculated from actual data - CAT type has: id, name, class_id, term_id, subject_id, max_marks, date
  const stats = {
    total: cats?.length || 0,
    // Without workflow_status, just show total as both graded and pending are 0
    pending: 0,
    graded: cats?.length || 0,
    avgScore: 0 // Would need grade data to calculate
  };

  const resetForm = () => {
    setFormData({
      name: '',
      classId: '',
      subjectId: '',
      // INV-TIME-001: assessments.due_date is DATE; reset from tenant today.
      assessmentDate: tenantToday(locale.timezone),
      maxScore: '30',
    });
  };

  const openCreateDialog = () => {
    resetForm();
    setIsCreateDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.name || !formData.classId || !formData.subjectId) {
      toast.error('Please fill in all required fields');
      return;
    }

    createMutation.mutate(
      {
        title: formData.name,
        type: 'CAT',
        class_id: formData.classId,
        subject_id: formData.subjectId,
        date: formData.assessmentDate,
        max_marks: parseInt(formData.maxScore, 10),
      },
      {
        onSuccess: () => {
          setIsCreateDialogOpen(false);
          resetForm();
        },
      }
    );
  };

  // Loading state
  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load CAT data"
        message="Please try again or contact support."
        retry={() => { void queryClient.invalidateQueries({ queryKey: ['cats'] });/* void: invalidateQueries does not reject by default */ }}
      />
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, letterSpacing: '-0.015em', display: 'flex', alignItems: 'center', gap: 1 }}>
            <AssignmentTurnedInIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
            CAT Management
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Continuous Assessment Tests for Primary School
          </Box>
        </div>
        <Button onClick={openCreateDialog} disabled={configLoading}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Create New CAT
        </Button>
      </Box>

      {/* Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total CATs</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.total}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending Grading</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{stats.pending}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Graded</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{stats.graded}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Score</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.avgScore}%</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Filters */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2 }}>
            <Select value={selectedClass} onValueChange={setSelectedClass}>
              <SelectTrigger sx={{ width: '200px' }}>
                <FilterListIcon sx={{ height: 16, width: 16, mr: 1 }} />
                <SelectValue placeholder="All Classes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                {classes?.map(cls => (
                  <SelectItem key={cls.id} value={cls.id}>{cls.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={selectedTerm} onValueChange={setSelectedTerm}>
              <SelectTrigger sx={{ width: '200px' }}>
                <CalendarTodayIcon sx={{ height: 16, width: 16, mr: 1 }} />
                <SelectValue placeholder="All Terms" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Terms</SelectItem>
                {terms?.map(term => (
                  <SelectItem key={term.id} value={term.id}>{term.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </CardContent>
      </Card>

      {/* CATs Table */}
      <Card>
        <CardHeader>
          <CardTitle>Continuous Assessment Tests</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>Loading...</Box>
          ) : cats?.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Assessment</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Max Score</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cats.map((cat) => (
                  <TableRow key={cat.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{cat.name}</TableCell>
                    <TableCell>{cat.class_id || '-'}</TableCell>
                    <TableCell>{cat.subject_id || '-'}</TableCell>
                    <TableCell>{cat.date ? formatDbDate(cat.date, 'MMM d, yyyy') : '-'}</TableCell>
                    <TableCell>{cat.max_marks || '-'}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        Active
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm" disabled title="CAT grade entry coming soon" aria-label="Enter Grades (coming soon)">Enter Grades</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              No CATs found. Create your first CAT to get started.
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <CreateCATDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        formData={formData}
        setFormData={setFormData}
        onSubmit={handleSubmit}
        isPending={createMutation.isPending || configLoading}
        classes={classes}
        subjects={subjects?.map((s) => ({ id: s.id, name: s.name })) ?? []}
      />
    </Box>
  );
};

export default CATManagement;
