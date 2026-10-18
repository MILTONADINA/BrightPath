import React, { useState } from 'react';
import { fetchActiveStudentCount } from "@/lib/api/students-count";

import DescriptionIcon from "@mui/icons-material/Description";
import GpsFixedIcon from "@mui/icons-material/GpsFixed";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import SchoolIcon from "@mui/icons-material/School";

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ErrorState } from '@/components/shared/ErrorState';
import {
  fetchBECEPrepModules,
  fetchActiveStudents,
} from '@/lib/api/institution';
import { PracticeTestList } from '@/components/exams/PracticeTestList';

import Box from "@mui/material/Box";

const BECEPrep: React.FC = () => {
  // The real tenant-wide figure, not the length of a capped picker page.
  const { data: activeStudentCount, error: countError, refetch: refetchCount } = useQuery({
    queryKey: ['active-student-count'],
    queryFn: fetchActiveStudentCount,
  });
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [selectedStudent, setSelectedStudent] = useState<string>('');

  // BECE subjects (aligned with Ghanaian curriculum)
  const subjects = [
    { value: 'all', label: 'All Subjects' },
    { value: 'english', label: 'English Language' },
    { value: 'mathematics', label: 'Mathematics' },
    { value: 'science', label: 'Integrated Science' },
    { value: 'social_studies', label: 'Social Studies' },
    { value: 'rme', label: 'Religious & Moral Education' },
    { value: 'french', label: 'French' },
    { value: 'ict', label: 'ICT' },
    { value: 'ghanaian_language', label: 'Ghanaian Language' }
  ];

  // Fetch students using service layer
  const { data: students, error: studentsError, refetch: refetchStudents } = useQuery({
    queryKey: ['jss-students', tenantId],
    queryFn: () => fetchActiveStudents(),
    enabled: !!tenantId
  });

  // Fetch BECE modules using service layer
  const { data: modules, isLoading, error: modulesError, refetch: refetchModules } = useQuery({
    queryKey: ['bece-modules', tenantId, selectedSubject],
    queryFn: () => fetchBECEPrepModules(
      tenantId!,
      selectedSubject !== 'all' ? selectedSubject : undefined
    ),
    enabled: !!tenantId
  });

  const getSubjectColor = (subject: string) => {
    const colors: Record<string, string> = {
      english: 'bg-blue-500',
      mathematics: 'bg-red-500',
      science: 'bg-green-500',
      social_studies: 'bg-purple-500',
      rme: 'bg-yellow-500',
      french: 'bg-pink-500',
      ict: 'bg-cyan-500',
      ghanaian_language: 'bg-orange-500'
    };
    return colors[subject] || 'bg-gray-500';
  };

  const getDifficultyBadge = (level: string): "default" | "secondary" | "destructive" | "outline" | "success" | "warning" => {
    switch (level) {
      case 'easy': return 'success';
      case 'medium': return 'warning';
      case 'hard': return 'destructive';
      default: return 'outline';
    }
  };

  const readError = countError || studentsError || modulesError;
  // INV-TRUTH-001: failed BECE reads are unavailable, not zero modules/students.
  if (readError) return <ErrorState error={readError} retry={() => { void Promise.all([refetchCount(), refetchStudents(), refetchModules()]); }} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <SchoolIcon sx={{ height: 32, width: 32, color: 'warning.dark' }} />
            BECE Preparation
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Basic Education Certificate Examination preparation modules
          </Box>
        </div>
      </Box>

      {/* Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Modules</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{modules?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Subjects Covered</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>
              {new Set(modules?.map(m => m.subject)).size || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            {/* Was "Students Enrolled" over `students?.length` — the length of a
                PICKER page capped at take:100, so any school past 100 read
                exactly 100 forever. It also counted every active student in the
                tenant, not prep enrolees, so the label was wrong too. */}
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Students</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{activeStudentCount ?? '—'}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            {/* Was a literal "0%" plus a <Progress value={0} /> bar, with no query
                behind either — a definite measurement asserted next to three cards
                that ARE fetched from tenant data. There is no per-student module
                progress source yet (fetchBECEPrepModules returns [] because no
                backend BECE endpoint exists), so this follows the same convention
                as the Active Students card two cards left: an em dash, and the
                "(coming soon)" labelling used everywhere else on this page. */}
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg. Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <Box
              sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}
              title="Progress tracking coming soon"
              aria-label="Average progress (coming soon)"
            >{'\u2014'}</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Filters */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2 }}>
            <Box sx={{ flex: 1 }}>
              <Select value={selectedStudent} onValueChange={setSelectedStudent}>
                <SelectTrigger>
                  <SelectValue placeholder="Select student to track..." />
                </SelectTrigger>
                <SelectContent>
                  {students?.map(student => (
                    <SelectItem key={student.id} value={student.id}>
                      {student.first_name} {student.last_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
            <Select value={selectedSubject} onValueChange={setSelectedSubject}>
              <SelectTrigger sx={{ width: '200px' }}>
                <SelectValue placeholder="Subject" />
              </SelectTrigger>
              <SelectContent>
                {subjects.map(subject => (
                  <SelectItem key={subject.value} value={subject.value}>
                    {subject.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </CardContent>
      </Card>

      <Tabs defaultValue="modules">
        <TabsList>
          <TabsTrigger value="modules">
            <MenuBookIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Learning Modules
          </TabsTrigger>
          <TabsTrigger value="practice">
            <GpsFixedIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Practice Exams
          </TabsTrigger>
          <TabsTrigger value="pastpapers">
            <DescriptionIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Past Papers
          </TabsTrigger>
        </TabsList>

        <TabsContent value="modules" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {isLoading ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>Loading modules...</Box>
          ) : modulesError ? (
            <ErrorState error={modulesError} retry={() => refetchModules()} />
          ) : modules?.length === 0 ? (
            <Card>
              <CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
                No BECE prep modules available. Add modules to get started.
              </CardContent>
            </Card>
          ) : (
            <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
              {modules?.map((module) => (
                <Card key={module.id} sx={{ overflow: 'hidden' }}>
                  <div className={`h-2 ${getSubjectColor(module.subject)}`} />
                  <CardHeader sx={{ pb: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                      <div>
                        <Badge variant="outline" sx={{ mb: 1, textTransform: 'capitalize' }}>
                          {module.subject.replace('_', ' ')}
                        </Badge>
                        <CardTitle sx={{ fontSize: '1.125rem' }}>{module.topic}</CardTitle>
                      </div>
                    </Box>
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                      {module.learning_objectives && module.learning_objectives.length > 0 && (
                        <div>
                          <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', mb: 0.5 }}>Learning Objectives</Box>
                          <Box component="ul" sx={{ fontSize: '0.875rem', listStyleType: 'disc', listStylePosition: 'inside' }}>
                            {module.learning_objectives.slice(0, 2).map((obj) => (
                              <Box component="li" key={obj} sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{obj}</Box>
                            ))}
                          </Box>
                        </div>
                      )}
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 1 }}>
                        <Badge variant={getDifficultyBadge(module.difficulty_level)}>
                          {module.difficulty_level}
                        </Badge>
                        <Button size="sm" disabled title="Module launch coming soon" aria-label="Start module (coming soon)">
                          <PlayArrowIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                          Start
                        </Button>
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              ))}
            </Box>
          )}
        </TabsContent>

        <TabsContent value="practice">
          <PracticeTestList 
            examType="BECE" 
            subject={selectedSubject !== 'all' ? selectedSubject : undefined} 
            studentId={selectedStudent || undefined}
          />
        </TabsContent>

        <TabsContent value="pastpapers">
          <Card>
            <CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
              Past papers will be available here for revision and practice.
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
};

export default BECEPrep;
