import React, { useState } from 'react';
import { useDeferredValue } from 'react';
import { fetchActiveStudentCount } from "@/lib/api/students-count";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import GpsFixedIcon from "@mui/icons-material/GpsFixed";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useQuery } from '@tanstack/react-query';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useKCPEPrep } from "@/hooks/primary/useKCPEPrep";
import { PracticeTestList } from '@/components/exams/PracticeTestList';
import { ErrorState } from '@/components/shared/ErrorState';
import {
  kcpeProgressActionLabel,
  nextKCPEProgressStatus,
} from './kcpe-progress-view';
import { KCPEStudentPicker } from './KCPEStudentPicker';

import Box from "@mui/material/Box";

const KCPEPrep: React.FC = () => {
  // The real tenant-wide figure, not the length of a capped picker page.
  const { data: activeStudentCount, error: countError, refetch: refetchCount } = useQuery({
    queryKey: ['active-student-count'],
    queryFn: fetchActiveStudentCount,
  });
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id ?? undefined;
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [selectedStudent, setSelectedStudent] = useState<string>('');
  const [studentSearch, setStudentSearch] = useState('');
  const [studentPage, setStudentPage] = useState(1);
  const deferredStudentSearch = useDeferredValue(studentSearch.trim());

  // Subjects for KCPE
  const subjects = [
    { value: 'all', label: 'All Subjects' },
    { value: 'mathematics', label: 'Mathematics' },
    { value: 'english', label: 'English' },
    { value: 'kiswahili', label: 'Kiswahili' },
    { value: 'science', label: 'Science' },
    { value: 'social_studies', label: 'Social Studies' },
    { value: 'religious_education', label: 'Religious Education' }
  ];

  // Use custom hook
  const { 
    students,
    studentTotal,
    studentHasMore,
    modules, 
    studentProgress, 
    stats, 
    isLoading: hookLoading, 
    isModulesLoading,
    isStatsLoading,
    isStudentProgressLoading,
    error: prepError,
    refetch: refetchPrep,
    updateProgressMutation 
  } = useKCPEPrep(
    tenantId, selectedSubject, selectedStudent, deferredStudentSearch, studentPage,
  );
  
  const modulesLoading = isModulesLoading ?? hookLoading;

  const getSubjectColor = (subject: string) => {
    const colors: Record<string, string> = {
      mathematics: '#3b82f6',
      english: '#22c55e',
      kiswahili: '#a855f7',
      science: '#f97316',
      social_studies: '#ec4899',
      religious_education: '#eab308'
    };
    return colors[subject] || '#6b7280';
  };

  const getProgressStatus = (moduleId: string) => {
    const progress = studentProgress?.find(p => p.module_id === moduleId);
    return progress?.status || 'not_started';
  };

  const readError = countError || prepError;
  // INV-TRUTH-001: failed prep/count reads are unavailable, not zero modules or students.
  if (readError) return <ErrorState error={readError} retry={() => { void Promise.all([refetchCount(), refetchPrep()]); }} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, letterSpacing: '-0.015em', display: 'flex', alignItems: 'center', gap: 1 }}>
            <MenuBookIcon sx={{ height: 32, width: 32, color: 'success.main' }} />
            KCPE Preparation
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Kenya Certificate of Primary Education exam prep modules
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
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{isStatsLoading ? '—' : (stats?.totalModules ?? 0)}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{isStatsLoading ? '—' : (stats?.completedModules ?? 0)}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>
              {isStatsLoading ? '—' : `${stats?.progressPercent ?? 0}%`}
            </Box>
            {!isStatsLoading && <Progress value={stats?.progressPercent ?? 0} sx={{ mt: 1 }} />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            {/* Was `students?.length` — the length of a PICKER page capped at
                take:100, so any school past 100 read exactly 100 forever. */}
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Students</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{activeStudentCount ?? '—'}</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Filters */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2 }}>
            <KCPEStudentPicker
              students={students ?? []} selectedStudent={selectedStudent}
              search={studentSearch} page={studentPage} total={studentTotal}
              hasMore={studentHasMore} onSelectedStudentChange={setSelectedStudent}
              onSearchChange={(value) => { setStudentSearch(value); setStudentPage(1); }}
              onPageChange={setStudentPage}
            />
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

      {/* Modules by Subject */}
      <Tabs defaultValue="modules">
        <TabsList>
          <TabsTrigger value="modules">
            <DescriptionIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Prep Modules
          </TabsTrigger>
          <TabsTrigger value="practice">
            <GpsFixedIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Practice Tests
          </TabsTrigger>
          <TabsTrigger value="results">
            <EmojiEventsIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Results
          </TabsTrigger>
        </TabsList>

        <TabsContent value="modules" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {modulesLoading || isStudentProgressLoading ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              {modulesLoading ? 'Loading modules...' : 'Loading student progress...'}
            </Box>
          ) : modules?.length === 0 ? (
            <Card>
              <CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
                No KCPE prep modules available. Add modules to get started.
              </CardContent>
            </Card>
          ) : (
            <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
              {modules?.map((module) => {
                const status = getProgressStatus(module.id);
                return (
                  <Card key={module.id} sx={{ overflow: 'hidden' }}>
                    <Box sx={{ height: 8, bgcolor: getSubjectColor(module.subject) }} />
                    <CardHeader sx={{ pb: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                        <div>
                          <Badge variant="outline" sx={{ mb: 1 }}>{module.subject.replace('_', ' ')}</Badge>
                          <CardTitle sx={{ fontSize: '1.125rem' }}>{module.topic}</CardTitle>
                        </div>
                        {status === 'completed' && (
                          <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
                        )}
                        {status === 'in_progress' && (
                          <AccessTimeIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
                        )}
                      </Box>
                      {module.subtopic && (
                        <CardDescription>{module.subtopic}</CardDescription>
                      )}
                    </CardHeader>
                    <CardContent>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Badge variant="secondary">{module.difficulty_level}</Badge>
                        {selectedStudent && (
                          <Button
                            size="sm"
                            variant={status === 'completed' ? 'outline' : 'default'}
                            onClick={() => {
                              const nextStatus = nextKCPEProgressStatus(status);
                              if (nextStatus) updateProgressMutation.mutate({
                                moduleId: module.id,
                                status: nextStatus,
                              });
                            }}
                            disabled={updateProgressMutation.isPending || status === 'completed'}
                          >
                            {status === 'not_started' && (
                              <>
                                <PlayArrowIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                              </>
                            )}
                            {kcpeProgressActionLabel(status)}
                          </Button>
                        )}
                      </Box>
                    </CardContent>
                  </Card>
                );
              })}
            </Box>
          )}
        </TabsContent>

        <TabsContent value="practice">
          <PracticeTestList 
            examType="KCPE" 
            subject={selectedSubject !== 'all' ? selectedSubject : undefined} 
            studentId={selectedStudent || undefined}
          />
        </TabsContent>

        <TabsContent value="results">
          <Card>
            <CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
              Results will appear here after completing practice tests.
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
};

export default KCPEPrep;
