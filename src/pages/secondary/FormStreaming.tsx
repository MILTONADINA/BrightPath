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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <GridViewIcon className="h-8 w-8 text-blue-500" />
            Form Streaming & Rankings
          </h1>
          <p className="text-muted-foreground">
            Manage form streams and view student rankings
          </p>
        </div>
        <Select value={selectedForm} onValueChange={setSelectedForm}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Select form" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="1">Form 1</SelectItem>
            <SelectItem value="2">Form 2</SelectItem>
            <SelectItem value="3">Form 3</SelectItem>
            <SelectItem value="4">Form 4</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Streams</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{streams?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Subject Combinations</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{combinations?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Students Ranked</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{rankings?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Top Score</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">
              {rankings?.[0]?.average_marks?.toFixed(1) || '-'}
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="streams">
        <TabsList>
          <TabsTrigger value="streams">
            <PeopleIcon className="h-4 w-4 mr-2" />
            Streams
          </TabsTrigger>
          <TabsTrigger value="rankings">
            <EmojiEventsIcon className="h-4 w-4 mr-2" />
            Rankings
          </TabsTrigger>
          <TabsTrigger value="combinations">
            <EmojiEventsIcon className="h-4 w-4 mr-2" />
            Subject Combinations
          </TabsTrigger>
        </TabsList>

        <TabsContent value="streams" className="space-y-4">
          {streamsLoading ? (
            <div className="text-center py-8">Loading streams...</div>
          ) : streams?.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No streams configured for Form {selectedForm}.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {streams?.map((stream: FormStream) => (
                <Card key={stream.id} className="overflow-hidden">
                  <div className={`h-2 ${getStreamColor(stream.combination?.stream_type)}`} />
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-lg">Form {stream.form_level} {stream.stream_name}</CardTitle>
                        <CardDescription>
                          {stream.combination?.name || 'General'}
                        </CardDescription>
                      </div>
                      <Badge variant="outline">{stream.combination?.stream_type || 'mixed'}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {stream.class_teacher && (
                        <div className="text-sm">
                          <span className="text-muted-foreground">Class Teacher: </span>
                          {stream.class_teacher.first_name} {stream.class_teacher.last_name}
                        </div>
                      )}
                      <div className="text-sm">
                        <span className="text-muted-foreground">Capacity: </span>
                        {stream.max_capacity || 'Unlimited'}
                      </div>
                      <Button variant="outline" size="sm" className="w-full mt-2">
                        View Students
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="rankings" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUpIcon className="h-5 w-5" />
                Form {selectedForm} Rankings
              </CardTitle>
            </CardHeader>
            <CardContent>
              {rankings?.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No rankings available yet. Rankings will appear after exams are graded.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-16">Rank</TableHead>
                      <TableHead>Student</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="text-right">Average</TableHead>
                      <TableHead className="text-center">Grade</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rankings?.slice(0, 20).map((ranking: FormStudentRanking, index: number) => (
                      <TableRow key={ranking.id}>
                        <TableCell className="font-bold">
                          {index === 0 && <EmojiEventsIcon className="h-4 w-4 inline text-yellow-500 mr-1" />}
                          {index + 1}
                        </TableCell>
                        <TableCell>
                          {ranking.student?.first_name} {ranking.student?.last_name}
                        </TableCell>
                        <TableCell className="text-right">{ranking.total_marks?.toFixed(1)}</TableCell>
                        <TableCell className="text-right">{ranking.average_marks?.toFixed(2)}</TableCell>
                        <TableCell className="text-center">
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

        <TabsContent value="combinations" className="space-y-4">
          {combinations?.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No subject combinations defined yet.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {combinations?.map((combo: SubjectCombination) => (
                <Card key={combo.id}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-lg">{combo.name}</CardTitle>
                        <CardDescription>{combo.code}</CardDescription>
                      </div>
                      <Badge className={getStreamColor(combo.stream_type)}>
                        {combo.stream_type}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {combo.compulsory_subjects && (
                        <div>
                          <p className="text-sm font-medium text-muted-foreground mb-1">Compulsory</p>
                          <div className="flex flex-wrap gap-1">
                            {combo.compulsory_subjects.map((subject: string) => (
                              <Badge key={subject} variant="secondary" className="text-xs">{subject}</Badge>
                            ))}
                          </div>
                        </div>
                      )}
                      {combo.elective_subjects && (
                        <div>
                          <p className="text-sm font-medium text-muted-foreground mb-1">Electives</p>
                          <div className="flex flex-wrap gap-1">
                            {combo.elective_subjects.map((subject: string) => (
                              <Badge key={subject} variant="outline" className="text-xs">{subject}</Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default FormStreaming;
