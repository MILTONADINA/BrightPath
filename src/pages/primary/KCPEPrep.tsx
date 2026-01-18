import React, { useState } from 'react';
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
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  type KCPEPrepModule
} from '@/lib/api/institution';
import { useKCPEPrep } from "@/hooks/primary/useKCPEPrep";
import { PracticeTestList } from '@/components/exams/PracticeTestList';
import { useTranslation } from "react-i18next";

const KCPEPrep: React.FC = () => {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [selectedStudent, setSelectedStudent] = useState<string>('');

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
    modules, 
    studentProgress, 
    stats, 
    isLoading: hookLoading, 
    updateProgressMutation 
  } = useKCPEPrep(tenantId, selectedSubject, selectedStudent);
  
  const modulesLoading = hookLoading;

  const getSubjectColor = (subject: string) => {
    const colors: Record<string, string> = {
      mathematics: 'bg-blue-500',
      english: 'bg-green-500',
      kiswahili: 'bg-purple-500',
      science: 'bg-orange-500',
      social_studies: 'bg-pink-500',
      religious_education: 'bg-yellow-500'
    };
    return colors[subject] || 'bg-gray-500';
  };

  const getProgressStatus = (moduleId: string) => {
    const progress = studentProgress?.find(p => p.module_id === moduleId);
    return progress?.status || 'not_started';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <MenuBookIcon className="h-8 w-8 text-green-500" />
            KCPE Preparation
          </h1>
          <p className="text-muted-foreground">
            Kenya Certificate of Primary Education exam prep modules
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Modules</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalModules || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats?.completedModules || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{stats?.progressPercent || 0}%</div>
            <Progress value={stats?.progressPercent || 0} className="mt-2" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Students</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">{students?.length || 0}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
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
            </div>
            <Select value={selectedSubject} onValueChange={setSelectedSubject}>
              <SelectTrigger className="w-[200px]">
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
          </div>
        </CardContent>
      </Card>

      {/* Modules by Subject */}
      <Tabs defaultValue="modules">
        <TabsList>
          <TabsTrigger value="modules">
            <DescriptionIcon className="h-4 w-4 mr-2" />
            Prep Modules
          </TabsTrigger>
          <TabsTrigger value="practice">
            <GpsFixedIcon className="h-4 w-4 mr-2" />
            Practice Tests
          </TabsTrigger>
          <TabsTrigger value="results">
            <EmojiEventsIcon className="h-4 w-4 mr-2" />
            Results
          </TabsTrigger>
        </TabsList>

        <TabsContent value="modules" className="space-y-4">
          {modulesLoading ? (
            <div className="text-center py-8">Loading modules...</div>
          ) : modules?.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No KCPE prep modules available. Add modules to get started.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {modules?.map((module) => {
                const status = getProgressStatus(module.id);
                return (
                  <Card key={module.id} className="overflow-hidden">
                    <div className={`h-2 ${getSubjectColor(module.subject)}`} />
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between">
                        <div>
                          <Badge variant="outline" className="mb-2">{module.subject.replace('_', ' ')}</Badge>
                          <CardTitle className="text-lg">{module.topic}</CardTitle>
                        </div>
                        {status === 'completed' && (
                          <CheckCircleIcon className="h-5 w-5 text-green-500" />
                        )}
                        {status === 'in_progress' && (
                          <AccessTimeIcon className="h-5 w-5 text-yellow-500" />
                        )}
                      </div>
                      {module.subtopic && (
                        <CardDescription>{module.subtopic}</CardDescription>
                      )}
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center justify-between">
                        <Badge variant="secondary">{module.difficulty_level}</Badge>
                        {selectedStudent && (
                          <Button 
                            size="sm"
                            variant={status === 'completed' ? 'outline' : 'default'}
                            onClick={() => updateProgressMutation.mutate({
                              moduleId: module.id,
                              status: status === 'completed' ? 'in_progress' : 'completed'
                            })}
                            disabled={updateProgressMutation.isPending}
                          >
                            {status === 'completed' ? 'Completed' : (
                              <>
                                <PlayArrowIcon className="h-4 w-4 mr-1" />
                                Start
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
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
            <CardContent className="py-8 text-center text-muted-foreground">
              Results will appear here after completing practice tests.
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default KCPEPrep;
