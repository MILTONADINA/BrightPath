import React, { useState } from 'react';
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import GpsFixedIcon from "@mui/icons-material/GpsFixed";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PersonIcon from "@mui/icons-material/Person";
import SearchIcon from "@mui/icons-material/Search";
import StarIcon from "@mui/icons-material/Star";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from '@/contexts/AuthContext';
import { useClasses } from '@/hooks/useClasses';
import { useReadingLevelsWithStudents } from '@/hooks/usePrimary';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { format } from 'date-fns';
import { useTranslation } from "react-i18next";

const ReadingProgram: React.FC = () => {
  const { PersonIcon, tenantId, error: authError } = useAuth();
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Use existing hook instead of inline query
  const { classes, error } = useClasses();

  // Use hook instead of inline query
  const { data: readingData, isLoading, error: readingDataError } = useReadingLevelsWithStudents(tenantId, selectedClass);

  // Reading level definitions
  const readingLevels = [
    { level: 'Pre-emergent', color: 'bg-gray-100', description: 'Beginning reader', min: 0 },
    { level: 'Emergent', color: 'bg-red-100', description: 'Learning letter sounds', min: 1 },
    { level: 'Early', color: 'bg-orange-100', description: 'Simple words and sentences', min: 2 },
    { level: 'Transitional', color: 'bg-yellow-100', description: 'Short stories', min: 3 },
    { level: 'Fluent', color: 'bg-green-100', description: 'Reading independently', min: 4 },
    { level: 'Advanced', color: 'bg-blue-100', description: 'Complex texts', min: 5 }
  ];

  // Filter students
  const filteredStudents = readingData?.filter(s =>
    `${s.first_name} ${s.last_name}`.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Calculate stats
  const levelDistribution = readingLevels.map(level => ({
    ...level,
    count: filteredStudents?.filter(s => s.reading_level === level.level).length || 0
  }));

  const averageFluency = filteredStudents?.length
    ? Math.round(filteredStudents.reduce((sum, s) => sum + (s.fluency_wpm || 0), 0) / filteredStudents.length)
    : 0;

  const getLevelColor = (level: string) => {
    const found = readingLevels.find(l => l.level === level);
    return found?.color || 'bg-gray-100';
  };

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              <MenuBookIcon className="h-8 w-8 text-purple-500" />
              Reading Program
            </h1>
            <p className="text-muted-foreground">
              Track student literacy and reading progress
            </p>
          </div>
          <Button>
            <TrendingUpIcon className="mr-2 h-4 w-4" />
            Run Assessment
          </Button>
        </div>

        {/* Stats Overview */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Students</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{filteredStudents?.length || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Avg. Fluency</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{averageFluency} WPM</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">At Grade Level</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">
                {filteredStudents?.filter(s => ['Fluent', 'Advanced'].includes(s.reading_level)).length || 0}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Need Support</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-600">
                {filteredStudents?.filter(s => ['Pre-emergent', 'Emergent'].includes(s.reading_level)).length || 0}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Level Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GpsFixedIcon className="h-5 w-5" />
              Reading Level Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
              {levelDistribution.map((level) => (
                <div key={level.level} className={`p-4 rounded-lg ${level.color}`}>
                  <p className="font-medium">{level.level}</p>
                  <p className="text-2xl font-bold">{level.count}</p>
                  <p className="text-xs text-muted-foreground">{level.description}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Filters */}
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search students..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={selectedClass} onValueChange={setSelectedClass}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="All Classes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Classes</SelectItem>
              {classes?.map(cls => (
                <SelectItem key={cls.id} value={cls.id}>{cls.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Student List */}
        <Card>
          <CardHeader>
            <CardTitle>Student Reading Progress</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8">Loading...</div>
            ) : filteredStudents?.length ? (
              <div className="space-y-3">
                {filteredStudents.map((student) => (
                  <div 
                    key={student.id} 
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
                        <PersonIcon className="h-5 w-5 text-gray-500" />
                      </div>
                      <div>
                        <p className="font-medium">{student.first_name} {student.last_name}</p>
                        <p className="text-sm text-muted-foreground">
                          {student.classes?.name || 'No Class'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">Fluency</p>
                        <p className="font-medium">{student.fluency_wpm || '-'} WPM</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">Accuracy</p>
                        <p className="font-medium">{student.accuracy_percent || '-'}%</p>
                      </div>
                      <Badge className={getLevelColor(student.reading_level)}>
                        {student.reading_level}
                      </Badge>
                      <Button variant="ghost" size="sm">
                        Record Assessment
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                No students found
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
};

// Simulated reading level generator
function getSimulatedReadingLevel() {
  const levels = ['Pre-emergent', 'Emergent', 'Early', 'Transitional', 'Fluent', 'Advanced'];
  const weights = [0.05, 0.1, 0.2, 0.3, 0.25, 0.1];
  const random = Math.random();
  let cumulative = 0;
  for (let i = 0; i < levels.length; i++) {
    cumulative += weights[i];
    if (random < cumulative) return levels[i];
  }
  return levels[3];
}

export default ReadingProgram;
