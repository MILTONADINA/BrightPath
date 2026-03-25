import React, { useState } from 'react';
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import GridViewIcon from "@mui/icons-material/GridView";
import PeopleIcon from "@mui/icons-material/People";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { ErrorState } from "@/components/shared/ErrorState";
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  fetchFormStreams,
  fetchFormRankingHistory,
  fetchSubjectCombinations,
  type FormStream,
  type FormStudentRanking,
  type SubjectCombination
} from '@/lib/api/institution';
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

const FormStreaming: React.FC = () => {
  const { profile, error: authError } = useAuth();
  const tenantId = profile?.tenant_id;
  const [selectedForm, setSelectedForm] = useState<string>('1');

  // Sample academic year - in production, get from context
  const academicYearId = '00000000-0000-0000-0000-000000000001';

  // Fetch form streams using service layer
  const { data: streams, isLoading: streamsLoading, error: streamsError } = useQuery({
    queryKey: ['form-streams', tenantId, academicYearId, selectedForm],
    queryFn: () => fetchFormStreams(tenantId!, academicYearId, Number(selectedForm)),
    enabled: !!tenantId
  });

  // Fetch subject combinations using service layer
  const { data: combinations, error: combinationsError } = useQuery({
    queryKey: ['subject-combinations', tenantId],
    queryFn: () => fetchSubjectCombinations(tenantId!),
    enabled: !!tenantId
  });

  // Fetch rankings using service layer
  const { data: rankings, error: rankingsError } = useQuery({
    queryKey: ['form-rankings', tenantId, selectedForm],
    queryFn: () => fetchFormRankingHistory(tenantId!, { formLevel: Number(selectedForm) }),
    enabled: !!tenantId
  });

  const getStreamColor = (streamType?: string) => {
    const colors: Record<string, string> = {
      science: 'bg-blue-500',
      arts: 'bg-purple-500',
      commerce: 'bg-green-500',
      technical: 'bg-orange-500'
    };
    return colors[streamType || ''] || 'bg-gray-500';
  };

  const getGradeBadge = (grade?: string) => {
    const colors: Record<string, string> = {
      'A': 'bg-green-100 text-green-800',
      'A-': 'bg-green-100 text-green-800',
      'B+': 'bg-blue-100 text-blue-800',
      'B': 'bg-blue-100 text-blue-800',
      'B-': 'bg-blue-100 text-blue-800',
      'C+': 'bg-yellow-100 text-yellow-800',
      'C': 'bg-yellow-100 text-yellow-800',
      'C-': 'bg-orange-100 text-orange-800',
      'D+': 'bg-orange-100 text-orange-800',
      'D': 'bg-red-100 text-red-800',
      'D-': 'bg-red-100 text-red-800',
      'E': 'bg-red-100 text-red-800'
    };
    return colors[grade || ''] || 'bg-gray-100 text-gray-800';
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ flexDirection: { md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } ,  display: 'flex', flexDirection: 'column' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <GridViewIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
            Form Streaming & Rankings
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage form streams and view student rankings
          </Box>
        </div>
        <Select value={selectedForm} onValueChange={setSelectedForm}>
          <SelectTrigger sx={{ width: '150px' }}>
            <SelectValue placeholder="Select form" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="1">Form 1</SelectItem>
            <SelectItem value="2">Form 2</SelectItem>
            <SelectItem value="3">Form 3</SelectItem>
            <SelectItem value="4">Form 4</SelectItem>
          </SelectContent>
        </Select>
      </Box>

      {/* Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Streams</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{streams?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Subject Combinations</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{combinations?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Students Ranked</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{rankings?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Top Score</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>
              {rankings?.[0]?.average_marks?.toFixed(1) || '-'}
            </Box>
          </CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="streams">
        <TabsList>
          <TabsTrigger value="streams">
            <PeopleIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Streams
          </TabsTrigger>
          <TabsTrigger value="rankings">
            <EmojiEventsIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Rankings
          </TabsTrigger>
          <TabsTrigger value="combinations">
            <EmojiEventsIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Subject Combinations
          </TabsTrigger>
        </TabsList>

        <TabsContent value="streams" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {streamsLoading ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>Loading streams...</Box>
          ) : streams?.length === 0 ? (
            <Card>
              <CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
                No streams configured for Form {selectedForm}.
              </CardContent>
            </Card>
          ) : (
            <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
              {streams?.map((stream: FormStream) => (
                <Card key={stream.id} sx={{ overflow: 'hidden' }}>
                  <div className={`h-2 ${getStreamColor(stream.combination?.stream_type)}`} />
                  <CardHeader>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                      <div>
                        <CardTitle sx={{ fontSize: '1.125rem' }}>Form {stream.form_level} {stream.stream_name}</CardTitle>
                        <CardDescription>
                          {stream.combination?.name || 'General'}
                        </CardDescription>
                      </div>
                      <Badge variant="outline">{stream.combination?.stream_type || 'mixed'}</Badge>
                    </Box>
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      {stream.class_teacher && (
                        <Box sx={{ fontSize: '0.875rem' }}>
                          <Box component="span" sx={{ color: 'text.secondary' }}>Class Teacher: </Box>
                          {stream.class_teacher.first_name} {stream.class_teacher.last_name}
                        </Box>
                      )}
                      <Box sx={{ fontSize: '0.875rem' }}>
                        <Box component="span" sx={{ color: 'text.secondary' }}>Capacity: </Box>
                        {stream.max_capacity || 'Unlimited'}
                      </Box>
                      <Button variant="outline" size="sm" sx={{ width: '100%', mt: 1 }}>
                        View Students
                      </Button>
                    </Box>
                  </CardContent>
                </Card>
              ))}
            </Box>
          )}
        </TabsContent>

        <TabsContent value="rankings" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <TrendingUpIcon sx={{ height: 20, width: 20 }} />
                Form {selectedForm} Rankings
              </CardTitle>
            </CardHeader>
            <CardContent>
              {rankings?.length === 0 ? (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  No rankings available yet. Rankings will appear after exams are graded.
                </Box>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead sx={{ width: 64 }}>Rank</TableHead>
                      <TableHead>Student</TableHead>
                      <TableHead sx={{ textAlign: 'right' }}>Total</TableHead>
                      <TableHead sx={{ textAlign: 'right' }}>Average</TableHead>
                      <TableHead sx={{ textAlign: 'center' }}>Grade</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rankings?.slice(0, 20).map((ranking: FormStudentRanking, index: number) => (
                      <TableRow key={ranking.id}>
                        <TableCell sx={{ fontWeight: 700 }}>
                          {index === 0 && <EmojiEventsIcon sx={{ height: 16, width: 16, display: 'inline', color: 'warning.main', mr: 0.5 }} />}
                          {index + 1}
                        </TableCell>
                        <TableCell>
                          {ranking.student?.first_name} {ranking.student?.last_name}
                        </TableCell>
                        <TableCell sx={{ textAlign: 'right' }}>{ranking.total_marks?.toFixed(1)}</TableCell>
                        <TableCell sx={{ textAlign: 'right' }}>{ranking.average_marks?.toFixed(2)}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>
                          <Badge className={getGradeBadge(ranking.grade)}>
                            {ranking.grade || '-'}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="combinations" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {combinations?.length === 0 ? (
            <Card>
              <CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
                No subject combinations defined yet.
              </CardContent>
            </Card>
          ) : (
            <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
              {combinations?.map((combo: SubjectCombination) => (
                <Card key={combo.id}>
                  <CardHeader>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                      <div>
                        <CardTitle sx={{ fontSize: '1.125rem' }}>{combo.name}</CardTitle>
                        <CardDescription>{combo.code}</CardDescription>
                      </div>
                      <Badge className={getStreamColor(combo.stream_type)}>
                        {combo.stream_type}
                      </Badge>
                    </Box>
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                      {combo.compulsory_subjects && (
                        <div>
                          <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', mb: 0.5 }}>Compulsory</Box>
                          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                            {combo.compulsory_subjects.map((subject: string) => (
                              <Badge key={subject} variant="secondary" sx={{ fontSize: '0.75rem' }}>{subject}</Badge>
                            ))}
                          </Box>
                        </div>
                      )}
                      {combo.elective_subjects && (
                        <div>
                          <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', mb: 0.5 }}>Electives</Box>
                          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                            {combo.elective_subjects.map((subject: string) => (
                              <Badge key={subject} variant="outline" sx={{ fontSize: '0.75rem' }}>{subject}</Badge>
                            ))}
                          </Box>
                        </div>
                      )}
                    </Box>
                  </CardContent>
                </Card>
              ))}
            </Box>
          )}
        </TabsContent>
      </Tabs>
    </Box>
  );
};

export default FormStreaming;
