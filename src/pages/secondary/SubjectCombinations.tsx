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
import Box from "@mui/material/Box";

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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ flexDirection: { md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } ,  display: 'flex', flexDirection: 'column' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <LayersIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
            Subject Combinations
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage KCSE subject combinations and student assignments
          </Box>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          New Combination
        </Button>
      </Box>

      {/* Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(5, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Combinations</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.total}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Sciences</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{stats.science}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Arts</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{stats.arts}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Commerce</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{stats.commerce}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Students</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.totalStudents}</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Filters */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ flexDirection: { md: 'row' } ,  display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ flex: 1, position: 'relative' }}>
              <SearchIcon className="top-1/2 -translate-y-1/2" sx={{ position: 'absolute', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
              <Input
                placeholder="Search combinations..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                sx={{ pl: 5 }}
              />
            </Box>
            <Select value={selectedStream} onValueChange={setSelectedStream}>
              <SelectTrigger sx={{ width: '200px' }}>
                <FilterListIcon sx={{ height: 16, width: 16, mr: 1 }} />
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
          </Box>
        </CardContent>
      </Card>

      {/* Combinations Grid */}
      {isLoading ? (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
          <Box sx={{ textAlign: 'center' }}>
            <Box className="border-b-2" sx={{  animation: 'spin 1s linear infinite' ,  borderRadius: '9999px', height: '32px', width: '32px', borderColor: 'primary.main', mx: 'auto', mb: 2  }}></Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>Loading combinations...</Box>
          </Box>
        </Box>
      ) : filteredCombinations.length === 0 ? (
        <Card sx={{ gridColumn: '1 / -1' }}>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <LayersIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
            <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>No subject combinations found</Box>
            <Button onClick={() => setIsCreateDialogOpen(true)}>
              <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Create First Combination
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(1, minmax(0, 1fr))', gap: 2 }}>
          {filteredCombinations.map((combo) => (
            <Card key={combo.id || combo.code} sx={{ overflow: 'hidden' }}>
              <div className={`${getStreamColor(combo.stream as string)} p-3 text-white`}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box component="h3" sx={{ fontWeight: 700 }}>{combo.name}</Box>
                  <Badge variant="secondary" className="bg-white/20" sx={{ color: 'common.white' }}>
                    {combo.code}
                  </Badge>
                </Box>
              </div>
              <CardContent sx={{ pt: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {combo.compulsory_subjects && (
                    <div>
                      <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', mb: 0.5 }}>Compulsory Subjects</Box>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                        {(Array.isArray(combo.compulsory_subjects) ? combo.compulsory_subjects : []).map((subject: string) => (
                          <Badge key={subject} variant="outline" sx={{ fontSize: '0.75rem' }}>{subject}</Badge>
                        ))}
                      </Box>
                    </div>
                  )}
                  {combo.elective_subjects && (
                    <div>
                      <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', mb: 0.5 }}>Elective Subjects</Box>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                        {(Array.isArray(combo.elective_subjects) ? combo.elective_subjects : []).map((subject: string) => (
                          <Badge key={subject} variant="secondary" sx={{ fontSize: '0.75rem' }}>{subject}</Badge>
                        ))}
                      </Box>
                    </div>
                  )}
                  <Box sx={{ pt: 1.5, borderTop: 1, borderColor: 'divider', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.875rem', color: 'text.secondary' }}>
                      <PeopleIcon sx={{ height: 16, width: 16 }} />
                      {combo.student_count || 0} students
                    </Box>
                    <Button variant="ghost" size="sm">View Students</Button>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          ))}
        </Box>
      )}


      {/* Create Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent sx={{ maxWidth: 'lg' }}>
          <DialogHeader>
            <DialogTitle>Create Subject Combination</DialogTitle>
            <DialogDescription>
              Define a new subject combination for KCSE
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div>
              <Label>Combination Name</Label>
              <Input placeholder="e.g., Pure Sciences" />
            </div>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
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
            </Box>
            <div>
              <Label>Elective Subjects (comma separated)</Label>
              <Input placeholder="Physics, Chemistry, Biology" />
            </div>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button>Create Combination</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default SubjectCombinations;
