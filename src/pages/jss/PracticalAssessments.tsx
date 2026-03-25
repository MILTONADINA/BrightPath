import React, { useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ConstructionIcon from "@mui/icons-material/Construction";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import PeopleIcon from "@mui/icons-material/People";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { format } from 'date-fns';
import {
  fetchJSSPracticalAssessments,
  createJSSPracticalAssessment,
  fetchJSSPracticalScores,
  recordJSSPracticalScore,
  type JSSPracticalAssessment,
  type JSSPracticalScore
} from '@/lib/api/institution';
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

const PracticalAssessments: React.FC = () => {
  const { profile, error: authError } = useAuth();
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
    assessment_date: new Date().toISOString().split('T')[0]
  });

  // CBC Practical Subjects
  const practicalSubjects = [
    'Home Science',
    'Agriculture',
    'Art & Craft',
    'Music',
    'Physical Education',
    'Computer Studies',
    'Pre-Technical Studies'
  ];

  // Fetch assessments using service layer
  const { data: assessments, isLoading, error: assessmentsError } = useQuery({
    queryKey: ['jss-practical-assessments', tenantId],
    queryFn: () => fetchJSSPracticalAssessments(tenantId!),
    enabled: !!tenantId
  });

  // Fetch scores for selected assessment
  const { data: scores, error: scoresError } = useQuery({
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jss-practical-assessments'] });
      toast.success('Assessment created successfully');
      setIsCreateDialogOpen(false);
      setNewAssessment({
        subject: '',
        assessment_name: '',
        description: '',
        max_score: 100,
        skills_assessed: '',
        assessment_date: new Date().toISOString().split('T')[0]
      });
    },
    onError: () => {
      toast.error('Failed to create assessment');
    }
  });

  const getSubjectColor = (subject: string) => {
    const colors: Record<string, string> = {
      'Home Science': 'bg-pink-100 text-pink-800',
      'Agriculture': 'bg-green-100 text-green-800',
      'Art & Craft': 'bg-purple-100 text-purple-800',
      'Music': 'bg-blue-100 text-blue-800',
      'Physical Education': 'bg-orange-100 text-orange-800',
      'Computer Studies': 'bg-cyan-100 text-cyan-800',
      'Pre-Technical Studies': 'bg-yellow-100 text-yellow-800'
    };
    return colors[subject] || 'bg-gray-100 text-gray-800';
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ flexDirection: { md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } ,  display: 'flex', flexDirection: 'column' }}>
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
                      <Badge className={getSubjectColor(assessment.subject)}>
                        {assessment.subject}
                      </Badge>
                    </TableCell>
                    <TableCell>{format(new Date(assessment.assessment_date), 'MMM d, yyyy')}</TableCell>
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
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent sx={{ maxWidth: 'lg' }}>
          <DialogHeader>
            <DialogTitle>Create Practical Assessment</DialogTitle>
            <DialogDescription>
              Set up a new hands-on skills assessment for students
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div>
              <Label>Subject</Label>
              <Select value={newAssessment.subject} onValueChange={(v) => setNewAssessment(prev => ({ ...prev, subject: v }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Select subject" />
                </SelectTrigger>
                <SelectContent>
                  {practicalSubjects.map(subject => (
                    <SelectItem key={subject} value={subject}>{subject}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Assessment Name</Label>
              <Input 
                placeholder="e.g., Cooking Basic Meals"
                value={newAssessment.assessment_name}
                onChange={(e) => setNewAssessment(prev => ({ ...prev, assessment_name: e.target.value }))}
              />
            </div>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <div>
                <Label>Max Score</Label>
                <Input 
                  type="number"
                  value={newAssessment.max_score}
                  onChange={(e) => setNewAssessment(prev => ({ ...prev, max_score: Number(e.target.value) }))}
                />
              </div>
              <div>
                <Label>Date</Label>
                <Input 
                  type="date"
                  value={newAssessment.assessment_date}
                  onChange={(e) => setNewAssessment(prev => ({ ...prev, assessment_date: e.target.value }))}
                />
              </div>
            </Box>
            <div>
              <Label>Skills to Assess (comma separated)</Label>
              <Input 
                placeholder="e.g., Technique, Safety, Presentation"
                value={newAssessment.skills_assessed}
                onChange={(e) => setNewAssessment(prev => ({ ...prev, skills_assessed: e.target.value }))}
              />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea 
                placeholder="Describe the assessment requirements..."
                rows={3}
                value={newAssessment.description}
                onChange={(e) => setNewAssessment(prev => ({ ...prev, description: e.target.value }))}
              />
            </div>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleCreate}
              disabled={!newAssessment.subject || !newAssessment.assessment_name || createMutation.isPending}
            >
              {createMutation.isPending ? 'Creating...' : 'Create Assessment'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
                      <TableCell>{score.student?.first_name} {score.student?.last_name}</TableCell>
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
