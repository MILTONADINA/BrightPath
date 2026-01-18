import React, { useState } from 'react';
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import GpsFixedIcon from "@mui/icons-material/GpsFixed";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import SchoolIcon from "@mui/icons-material/School";
import { ErrorState } from "@/components/shared/ErrorState";
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  fetchBECEPrepModules,
  fetchActiveStudents,
  type BECEPrepModule
} from '@/lib/api/institution';
import { PracticeTestList } from '@/components/exams/PracticeTestList';
import { useTranslation } from "react-i18next";

const BECEPrep: React.FC = () => {
  const { profile, error: authError } = useAuth();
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
  const { data: students, error: studentsError } = useQuery({
    queryKey: ['jss-students', tenantId],
    queryFn: () => fetchActiveStudents(tenantId!),
    enabled: !!tenantId
  });

  // Fetch BECE modules using service layer
  const { data: modules, isLoading, error: modulesError } = useQuery({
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

  const getDifficultyBadge = (level: string) => {
    switch (level) {
      case 'easy': return 'bg-green-100 text-green-800';
      case 'medium': return 'bg-yellow-100 text-yellow-800';
      case 'hard': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <SchoolIcon className="h-8 w-8 text-amber-500" />
            BECE Preparation
          </h1>
          <p className="text-muted-foreground">
            Basic Education Certificate Examination preparation modules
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
            <div className="text-2xl font-bold">{modules?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Subjects Covered</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {new Set(modules?.map(m => m.subject)).size || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Students Enrolled</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">{students?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Avg. Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">0%</div>
            <Progress value={0} className="mt-2" />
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

      <Tabs defaultValue="modules">
        <TabsList>
          <TabsTrigger value="modules">
            <MenuBookIcon className="h-4 w-4 mr-2" />
            Learning Modules
          </TabsTrigger>
          <TabsTrigger value="practice">
            <GpsFixedIcon className="h-4 w-4 mr-2" />
            Practice Exams
          </TabsTrigger>
          <TabsTrigger value="pastpapers">
            <DescriptionIcon className="h-4 w-4 mr-2" />
            Past Papers
          </TabsTrigger>
        </TabsList>

        <TabsContent value="modules" className="space-y-4">
          {isLoading ? (
            <div className="text-center py-8">Loading modules...</div>
          ) : modules?.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No BECE prep modules available. Add modules to get started.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {modules?.map((module) => (
                <Card key={module.id} className="overflow-hidden">
                  <div className={`h-2 ${getSubjectColor(module.subject)}`} />
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div>
                        <Badge variant="outline" className="mb-2 capitalize">
                          {module.subject.replace('_', ' ')}
                        </Badge>
                        <CardTitle className="text-lg">{module.topic}</CardTitle>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {module.learning_objectives && module.learning_objectives.length > 0 && (
                        <div>
                          <p className="text-sm font-medium text-muted-foreground mb-1">Learning Objectives</p>
                          <ul className="text-sm list-disc list-inside">
                            {module.learning_objectives.slice(0, 2).map((obj) => (
                              <li key={obj} className="truncate">{obj}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      <div className="flex items-center justify-between pt-2">
                        <Badge className={getDifficultyBadge(module.difficulty_level)}>
                          {module.difficulty_level}
                        </Badge>
                        <Button size="sm">
                          <PlayArrowIcon className="h-4 w-4 mr-1" />
                          Start
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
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
            <CardContent className="py-8 text-center text-muted-foreground">
              Past papers will be available here for revision and practice.
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default BECEPrep;
