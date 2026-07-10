import React, { useMemo, useState } from 'react';

import GpsFixedIcon from "@mui/icons-material/GpsFixed";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PersonIcon from "@mui/icons-material/Person";

import SearchIcon from "@mui/icons-material/Search";

import TrendingUpIcon from "@mui/icons-material/TrendingUp";

import { useAuth } from '@/contexts/AuthContext';
import { useClasses } from '@/hooks/useClasses';
import { useReadingLevelsWithStudents } from '@/hooks/usePrimary';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import Box from "@mui/material/Box";

// The reading-levels endpoint returns raw reading_levels rows: student identity
// is nested under `students` (not flat) and there is no class relation. These
// shapes flatten it to what this page renders.
interface RawReadingRow {
  id: string;
  student_id: string;
  reading_level: string;
  fluency_wpm: number | null;
  accuracy_percent: number | null;
  students?: {
    first_name?: string | null;
    last_name?: string | null;
    admission_number?: string | null;
    profiles?: { full_name?: string | null } | null;
  } | null;
}

interface ReadingStudent {
  id: string;
  full_name: string;
  admission_number: string;
  reading_level: string;
  fluency_wpm: number | null;
  accuracy_percent: number | null;
}

const ReadingProgram: React.FC = () => {
  const { getCurrentTenantId } = useAuth();
  const tenantId = getCurrentTenantId() ?? undefined;
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Use existing hook instead of inline query
  const { classes } = useClasses();

  // Use hook instead of inline query
  const { data: readingData, isLoading } = useReadingLevelsWithStudents(tenantId, selectedClass);

  // Reading level definitions
  const readingLevels = [
    { level: 'Pre-emergent', color: '#f3f4f6', description: 'Beginning reader', min: 0 },
    { level: 'Emergent', color: '#fee2e2', description: 'Learning letter sounds', min: 1 },
    { level: 'Early', color: '#ffedd5', description: 'Simple words and sentences', min: 2 },
    { level: 'Transitional', color: '#fef9c3', description: 'Short stories', min: 3 },
    { level: 'Fluent', color: '#dcfce7', description: 'Reading independently', min: 4 },
    { level: 'Advanced', color: '#dbeafe', description: 'Complex texts', min: 5 }
  ];

  // Flatten the nested API rows and dedup to the latest assessment per student
  // (rows arrive newest-first) so counts reflect students, not assessments.
  const students = useMemo<ReadingStudent[]>(() => {
    const rows = (readingData as unknown as RawReadingRow[] | undefined) ?? [];
    const seen = new Set<string>();
    const out: ReadingStudent[] = [];
    for (const r of rows) {
      if (seen.has(r.student_id)) continue;
      seen.add(r.student_id);
      const s = r.students;
      const name =
        `${s?.first_name ?? ''} ${s?.last_name ?? ''}`.trim() ||
        (s?.profiles?.full_name ?? '');
      out.push({
        id: r.id,
        full_name: name || 'Unknown Student',
        admission_number: s?.admission_number ?? '',
        reading_level: r.reading_level,
        fluency_wpm: r.fluency_wpm,
        accuracy_percent: r.accuracy_percent,
      });
    }
    return out;
  }, [readingData]);

  // Filter students by name
  const filteredStudents = students.filter((s) =>
    s.full_name.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  // Calculate stats
  const levelDistribution = readingLevels.map(level => ({
    ...level,
    count: filteredStudents?.filter(s => s.reading_level === level.level).length || 0
  }));

  const averageFluency = filteredStudents?.length
    ? Math.round(filteredStudents.reduce((sum, s) => sum + (s.fluency_wpm || 0), 0) / filteredStudents.length)
    : 0;

  const getLevelColor = (level: string): "default" | "secondary" | "destructive" | "outline" | "success" | "warning" => {
    const levelVariants: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
      'Pre-emergent': 'outline',
      'Emergent': 'destructive',
      'Early': 'warning',
      'Transitional': 'warning',
      'Fluent': 'success',
      'Advanced': 'secondary',
    };
    return levelVariants[level] || 'outline';
  };

  return (
    <>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, letterSpacing: '-0.015em', display: 'flex', alignItems: 'center', gap: 1 }}>
              <MenuBookIcon sx={{ height: 32, width: 32, color: 'secondary.main' }} />
              Reading Program
            </Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Track student literacy and reading progress
            </Box>
          </div>
          <Button disabled title="Reading assessment tooling coming soon" aria-label="Run Assessment (coming soon)">
            <TrendingUpIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Run Assessment
          </Button>
        </Box>

        {/* Stats Overview */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Students</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{filteredStudents?.length || 0}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg. Fluency</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{averageFluency} WPM</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>At Grade Level</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
                {filteredStudents?.filter(s => ['Fluent', 'Advanced'].includes(s.reading_level)).length || 0}
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Need Support</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>
                {filteredStudents?.filter(s => ['Pre-emergent', 'Emergent'].includes(s.reading_level)).length || 0}
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* Level Distribution */}
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <GpsFixedIcon sx={{ height: 20, width: 20 }} />
              Reading Level Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(6, 1fr)' }, gap: 2 }}>
              {levelDistribution.map((level) => (
                <Box key={level.level} sx={{ p: 2, borderRadius: '8px', bgcolor: level.color }}>
                  <Box component="p" sx={{ fontWeight: 500 }}>{level.level}</Box>
                  <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{level.count}</Box>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{level.description}</Box>
                </Box>
              ))}
            </Box>
          </CardContent>
        </Card>

        {/* Filters */}
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2 }}>
          <Box sx={{ flex: 1, position: 'relative' }}>
            <SearchIcon sx={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
            <Input
              placeholder="Search students..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              sx={{ pl: 5 }}
            />
          </Box>
          <Select value={selectedClass} onValueChange={setSelectedClass}>
            <SelectTrigger sx={{ width: '200px' }}>
              <SelectValue placeholder="All Classes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Classes</SelectItem>
              {classes?.map(cls => (
                <SelectItem key={cls.id} value={cls.id}>{cls.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Box>

        {/* Student List */}
        <Card>
          <CardHeader>
            <CardTitle>Student Reading Progress</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Box sx={{ textAlign: 'center', py: 4 }}>Loading...</Box>
            ) : filteredStudents?.length ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {filteredStudents.map((student) => (
                  <Box
                    key={student.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px', '&:hover': { bgcolor: 'action.hover' } }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Box sx={{ width: '40px', height: '40px', borderRadius: '9999px', bgcolor: 'gray.200', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <PersonIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
                      </Box>
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>{student.full_name}</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {student.admission_number || 'No admission number'}
                        </Box>
                      </div>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                      <Box sx={{ textAlign: 'right' }}>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Fluency</Box>
                        <Box component="p" sx={{ fontWeight: 500 }}>{student.fluency_wpm || '-'} WPM</Box>
                      </Box>
                      <Box sx={{ textAlign: 'right' }}>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Accuracy</Box>
                        <Box component="p" sx={{ fontWeight: 500 }}>{student.accuracy_percent || '-'}%</Box>
                      </Box>
                      <Badge variant={getLevelColor(student.reading_level)}>
                        {student.reading_level}
                      </Badge>
                      <Button variant="ghost" size="sm" disabled title="Reading assessment tooling coming soon" aria-label="Record Assessment (coming soon)">
                        Record Assessment
                      </Button>
                    </Box>
                  </Box>
                ))}
              </Box>
            ) : (
              <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                No students found
              </Box>
            )}
          </CardContent>
        </Card>
      </Box>
    </>
  );
};

// Simulated reading level generator
function _getSimulatedReadingLevel() {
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
