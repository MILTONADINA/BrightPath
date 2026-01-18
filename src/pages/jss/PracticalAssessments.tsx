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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <ConstructionIcon className="h-8 w-8 text-orange-500" />
            Practical Assessments
          </h1>
          <p className="text-muted-foreground">
            CBC hands-on skills assessment for JSS
          </p>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <AddIcon className="mr-2 h-4 w-4" />
          Create Assessment
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Assessments</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{assessments?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">This Term</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{assessments?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Subjects</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">
              {new Set(assessments?.map(a => a.subject)).size || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Students Assessed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{scores?.length || 0}</div>
          </CardContent>
        </Card>
      </div>

      {/* Assessment List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AssignmentTurnedInIcon className="h-5 w-5" />
            Assessment Records
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8">Loading assessments...</div>
          ) : assessments?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No assessments found. Create one to get started.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Assessment</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Max Score</TableHead>
                  <TableHead>Skills</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assessments?.map((assessment) => (
                  <TableRow key={assessment.id}>
                    <TableCell className="font-medium">{assessment.assessment_name}</TableCell>
                    <TableCell>
                      <Badge className={getSubjectColor(assessment.subject)}>
                        {assessment.subject}
                      </Badge>
                    </TableCell>
                    <TableCell>{format(new Date(assessment.assessment_date), 'MMM d, yyyy')}</TableCell>
                    <TableCell>{assessment.max_score}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {assessment.skills_assessed?.slice(0, 2).map((skill) => (
                          <Badge key={skill} variant="outline" className="text-xs">{skill}</Badge>
                        ))}
                        {(assessment.skills_assessed?.length || 0) > 2 && (
                          <Badge variant="outline" className="text-xs">+{(assessment.skills_assessed?.length || 0) - 2}</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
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
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Practical Assessment</DialogTitle>
            <DialogDescription>
              Set up a new hands-on skills assessment for students
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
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
            <div className="grid grid-cols-2 gap-4">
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
            </div>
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
          </div>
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
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{selectedAssessment?.assessment_name}</DialogTitle>
            <DialogDescription>
              Student scores for this assessment
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            {scores?.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No scores recorded yet.
              </div>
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
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PracticalAssessments;
