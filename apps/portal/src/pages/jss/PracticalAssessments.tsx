import React, { useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";

import ConstructionIcon from "@mui/icons-material/Construction";

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/shared/ErrorState';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { formatDbDate } from '@/lib/db-calendar-date';
import { fetchJSSPracticalAssessments, createJSSPracticalAssessment, fetchJSSPracticalScores, type JSSPracticalAssessment, type JSSPracticalScore } from '@/lib/api/institution';
import { PracticalAssessmentCreateDialog } from './PracticalAssessmentCreateDialog';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { tenantToday } from '@/lib/date/tenant-day';

import Box from "@mui/material/Box";

const PracticalAssessments: React.FC = () => {
  const { profile } = useAuth();
  const { locale, isLoading: configLoading } = useTenantConfig();
  const tenantId = profile?.tenant_id;
  const queryClient = useQueryClient();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [selectedAssessment, setSelectedAssessment] = useState<JSSPracticalAssessment | null>(null);

  // Form state
  const [newAssessment, setNewAssessment] = useState({
    subject: '',
    assessment_name: '',
    description: '',
    max_score: 100,
    skills_assessed: '',
    assessment_date: ''
  });

  React.useEffect(() => {
    if (!configLoading) {
      // INV-TIME-001: jss_practical_assessments.assessment_date is @db.Date.
      // Wait for the flat tenant timezone instead of pinning the UTC day.
      setNewAssessment((current) => current.assessment_date
        ? current
        : { ...current, assessment_date: tenantToday(locale.timezone) });
    }
  }, [configLoading, locale.timezone]);

  // Fetch assessments using service layer
  const { data: assessments, isLoading, error: assessmentsError, refetch: refetchAssessments } = useQuery({
    queryKey: ['jss-practical-assessments', tenantId],
    queryFn: () => fetchJSSPracticalAssessments(tenantId!),
    enabled: !!tenantId
  });

  // Fetch scores for selected assessment
  const { data: scores, error: scoresError, refetch: refetchScores } = useQuery({
    queryKey: ['jss-practical-scores', tenantId, selectedAssessment?.id],
    queryFn: () => fetchJSSPracticalScores(tenantId!, selectedAssessment!.id),
    enabled: !!tenantId && !!selectedAssessment?.id
  });

  // Create assessment mutation
  const createMutation = useMutation({
    mutationFn: () => createJSSPracticalAssessment(tenantId!, {
      subject: newAssessment.subject,
      assessment_name: newAssessment.assessment_name,
      description: newAssessment.description,
      max_score: newAssessment.max_score,
      skills_assessed: newAssessment.skills_assessed.split(',').map(s => s.trim()).filter(Boolean),
      assessment_date: newAssessment.assessment_date,
      created_by: profile?.id || ''
    }),
    onSuccess:async  () => {
     await  queryClient.invalidateQueries({ queryKey: ['jss-practical-assessments'] });
      toast.success('Assessment created successfully');
      setIsCreateDialogOpen(false);
      setNewAssessment({
        subject: '',
        assessment_name: '',
        description: '',
        max_score: 100,
        skills_assessed: '',
        assessment_date: tenantToday(locale.timezone)
      });
    },
    onError: () => {
      toast.error('Failed to create assessment');
    }
  });

  const handleCreate = () => createMutation.mutate();

  const getSubjectColor = (subject: string): "default" | "secondary" | "destructive" | "outline" | "success" | "warning" => {
    const colors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
      'Home Science': 'secondary',
      'Agriculture': 'success',
      'Art & Craft': 'secondary',
      'Music': 'secondary',
      'Physical Education': 'warning',
      'Computer Studies': 'secondary',
      'Pre-Technical Studies': 'warning'
    };
    return colors[subject] || 'outline';
  };

  const readError = assessmentsError || scoresError;
  // INV-TRUTH-001: failed assessment/score reads cannot become zero assessments or scores.
  if (readError) return <ErrorState error={readError} retry={() => { void refetchAssessments(); if (selectedAssessment) void refetchScores(); }} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <ConstructionIcon sx={{ height: 32, width: 32, color: 'warning.main' }} />
            Practical Assessments
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            CBC hands-on skills assessment for JSS
          </Box>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Create Assessment
        </Button>
      </Box>

      {/* Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Assessments</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{assessments?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>This Term</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{assessments?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Subjects</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>
              {new Set(assessments?.map(a => a.subject)).size || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Students Assessed</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{scores?.length || 0}</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Assessment List */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AssignmentTurnedInIcon sx={{ height: 20, width: 20 }} />
            Assessment Records
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>Loading assessments...</Box>
          ) : assessments?.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              No assessments found. Create one to get started.
            </Box>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Assessment</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Max Score</TableHead>
                  <TableHead>Skills</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assessments?.map((assessment) => (
                  <TableRow key={assessment.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{assessment.assessment_name}</TableCell>
                    <TableCell>
                      <Badge variant={getSubjectColor(assessment.subject)}>
                        {assessment.subject}
                      </Badge>
                    </TableCell>
                    <TableCell>{formatDbDate(assessment.assessment_date, 'MMM d, yyyy')}</TableCell>
                    <TableCell>{assessment.max_score}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                        {assessment.skills_assessed?.slice(0, 2).map((skill) => (
                          <Badge key={skill} variant="outline" sx={{ fontSize: '0.75rem' }}>{skill}</Badge>
                        ))}
                        {(assessment.skills_assessed?.length || 0) > 2 && (
                          <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>+{(assessment.skills_assessed?.length || 0) - 2}</Badge>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedAssessment(assessment)}
                      >
                        View Scores
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Create Assessment Dialog */}
      <PracticalAssessmentCreateDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        formData={newAssessment}
        onFormDataChange={setNewAssessment}
        onSubmit={handleCreate}
        isPending={createMutation.isPending}
      />

      {/* Scores Dialog */}
      <Dialog open={!!selectedAssessment} onOpenChange={() => setSelectedAssessment(null)}>
        <DialogContent sx={{ maxWidth: '2xl' }}>
          <DialogHeader>
            <DialogTitle>{selectedAssessment?.assessment_name}</DialogTitle>
            <DialogDescription>
              Student scores for this assessment
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ py: 2 }}>
            {scores?.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                No scores recorded yet.
              </Box>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Score</TableHead>
                    <TableHead>Comments</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {scores?.map((score: JSSPracticalScore) => (
                    <TableRow key={score.id}>
                      <TableCell>{score.students?.first_name} {score.students?.last_name}</TableCell>
                      <TableCell>{score.score} / {selectedAssessment?.max_score}</TableCell>
                      <TableCell>{score.teacher_comments || '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Box>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default PracticalAssessments;
