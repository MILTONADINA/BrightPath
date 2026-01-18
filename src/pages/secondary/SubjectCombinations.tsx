import React, { useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import BarChartIcon from "@mui/icons-material/BarChart";
import FilterListIcon from "@mui/icons-material/FilterList";
import LayersIcon from "@mui/icons-material/Layers";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import { ErrorState } from "@/components/shared/ErrorState";
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { fetchSubjectCombinations } from '@/lib/api/institution';
import { useTranslation } from "react-i18next";

const SubjectCombinations: React.FC = () => {
  const { profile, error: authError } = useAuth();
  const tenantId = profile?.tenant_id;
  const queryClient = useQueryClient();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [selectedStream, setSelectedStream] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Fetch combinations
  const { data: combinations, isLoading, error: combinationsError } = useQuery({
    queryKey: ['subject-combinations', tenantId, selectedStream],
    queryFn: () => fetchSubjectCombinations(tenantId!, selectedStream === 'all' ? undefined : selectedStream as "science" | "arts" | "commerce" | "technical"),
    enabled: !!tenantId
  });

  // Stream types
  const streamTypes = [
    { value: 'all', label: 'All Streams' },
    { value: 'science', label: 'Sciences', color: 'bg-blue-500' },
    { value: 'arts', label: 'Arts', color: 'bg-purple-500' },
    { value: 'commerce', label: 'Commerce', color: 'bg-green-500' },
    { value: 'technical', label: 'Technical', color: 'bg-orange-500' }
  ];

  // Sample combinations
  const sampleCombinations = [
    { 
      name: 'Pure Sciences', 
      code: 'SCI-1', 
      stream: 'science',
      compulsory: ['Mathematics', 'English', 'Kiswahili'],
      electives: ['Physics', 'Chemistry', 'Biology'],
      students: 45
    },
    { 
      name: 'Biological Sciences', 
      code: 'SCI-2', 
      stream: 'science',
      compulsory: ['Mathematics', 'English', 'Kiswahili'],
      electives: ['Biology', 'Chemistry', 'Agriculture'],
      students: 38
    },
    { 
      name: 'Humanities', 
      code: 'ART-1', 
      stream: 'arts',
      compulsory: ['Mathematics', 'English', 'Kiswahili'],
      electives: ['History', 'Geography', 'CRE/IRE'],
      students: 52
    },
    { 
      name: 'Languages', 
      code: 'ART-2', 
      stream: 'arts',
      compulsory: ['Mathematics', 'English', 'Kiswahili'],
      electives: ['Literature', 'French', 'German'],
      students: 28
    },
    { 
      name: 'Business Studies', 
      code: 'COM-1', 
      stream: 'commerce',
      compulsory: ['Mathematics', 'English', 'Kiswahili'],
      electives: ['Business Studies', 'Economics', 'Accounting'],
      students: 42
    },
    { 
      name: 'Technical Drawing', 
      code: 'TEC-1', 
      stream: 'technical',
      compulsory: ['Mathematics', 'English', 'Kiswahili'],
      electives: ['Physics', 'Computer Studies', 'Drawing & Design'],
      students: 22
    }
  ];

  // Filter combinations - use API data, fallback to empty array
  const filteredCombinations = (combinations || []).filter(combo => 
    (selectedStream === 'all' || combo.stream === selectedStream) &&
    (combo.name?.toLowerCase().includes(searchTerm.toLowerCase()) || combo.code?.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  // Stats - use API data
  const stats = {
    total: combinations?.length || 0,
    science: combinations?.filter(c => c.stream === 'science').length || 0,
    arts: combinations?.filter(c => c.stream === 'arts').length || 0,
    commerce: combinations?.filter(c => c.stream === 'commerce').length || 0,
    technical: combinations?.filter(c => c.stream === 'technical').length || 0,
    totalStudents: combinations?.reduce((acc, c) => acc + (c.student_count || 0), 0) || 0
  };

  const getStreamColor = (stream: string) => {
    return streamTypes.find(s => s.value === stream)?.color || 'bg-gray-500';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <LayersIcon className="h-8 w-8 text-indigo-500" />
            Subject Combinations
          </h1>
          <p className="text-muted-foreground">
            Manage KCSE subject combinations and student assignments
          </p>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <AddIcon className="mr-2 h-4 w-4" />
          New Combination
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-5">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Combinations</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Sciences</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{stats.science}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Arts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">{stats.arts}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Commerce</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats.commerce}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Students</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalStudents}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search combinations..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={selectedStream} onValueChange={setSelectedStream}>
              <SelectTrigger className="w-[200px]">
                <FilterListIcon className="h-4 w-4 mr-2" />
                <SelectValue placeholder="All Streams" />
              </SelectTrigger>
              <SelectContent>
                {streamTypes.map(stream => (
                  <SelectItem key={stream.value} value={stream.value}>
                    {stream.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Combinations Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading combinations...</p>
          </div>
        </div>
      ) : filteredCombinations.length === 0 ? (
        <Card className="col-span-full">
          <CardContent className="py-12 text-center">
            <LayersIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
            <p className="text-muted-foreground mb-4">No subject combinations found</p>
            <Button onClick={() => setIsCreateDialogOpen(true)}>
              <AddIcon className="mr-2 h-4 w-4" />
              Create First Combination
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCombinations.map((combo) => (
            <Card key={combo.id || combo.code} className="overflow-hidden">
              <div className={`${getStreamColor(combo.stream as string)} p-3 text-white`}>
                <div className="flex items-center justify-between">
                  <h3 className="font-bold">{combo.name}</h3>
                  <Badge variant="secondary" className="bg-white/20 text-white">
                    {combo.code}
                  </Badge>
                </div>
              </div>
              <CardContent className="pt-4">
                <div className="space-y-3">
                  {combo.compulsory_subjects && (
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-1">Compulsory Subjects</p>
                      <div className="flex flex-wrap gap-1">
                        {(Array.isArray(combo.compulsory_subjects) ? combo.compulsory_subjects : []).map((subject: string) => (
                          <Badge key={subject} variant="outline" className="text-xs">{subject}</Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  {combo.elective_subjects && (
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-1">Elective Subjects</p>
                      <div className="flex flex-wrap gap-1">
                        {(Array.isArray(combo.elective_subjects) ? combo.elective_subjects : []).map((subject: string) => (
                          <Badge key={subject} variant="secondary" className="text-xs">{subject}</Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="pt-3 border-t flex items-center justify-between">
                    <div className="flex items-center gap-1 text-sm text-muted-foreground">
                      <PeopleIcon className="h-4 w-4" />
                      {combo.student_count || 0} students
                    </div>
                    <Button variant="ghost" size="sm">View Students</Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}


      {/* Create Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Subject Combination</DialogTitle>
            <DialogDescription>
              Define a new subject combination for KCSE
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Combination Name</Label>
              <Input placeholder="e.g., Pure Sciences" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Code</Label>
                <Input placeholder="e.g., SCI-1" />
              </div>
              <div>
                <Label>Stream Type</Label>
                <Select>
                  <SelectTrigger>
                    <SelectValue placeholder="Select stream" />
                  </SelectTrigger>
                  <SelectContent>
                    {streamTypes.filter(s => s.value !== 'all').map(stream => (
                      <SelectItem key={stream.value} value={stream.value}>
                        {stream.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Elective Subjects (comma separated)</Label>
              <Input placeholder="Physics, Chemistry, Biology" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button>Create Combination</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SubjectCombinations;
