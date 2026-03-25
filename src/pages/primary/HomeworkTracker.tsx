import React, { useState } from 'react';
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import FilterListIcon from "@mui/icons-material/FilterList";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import { ErrorState } from "@/components/shared/ErrorState";
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useClasses } from '@/hooks/useClasses';
import { useSubjects } from '@/hooks/useSubjectCatalog';
import { useHomeworkAssignments, useCreateHomeworkAssignment } from '@/hooks/useTeacher';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { format, addDays } from 'date-fns';
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

const HomeworkTracker: React.FC = () => {
  const { user, tenantId, error: authError } = useAuth();
  const queryClient = useQueryClient();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [newHomework, setNewHomework] = useState({
    title: '',
    description: '',
    class_id: '',
    subject_id: '',
    due_date: format(addDays(new Date(), 3), 'yyyy-MM-dd'),
    estimated_minutes: 30,
    max_points: 10
  });

  // Use existing hooks instead of inline queries
  const { classes, error } = useClasses();
  const { data: subjects, error: subjectsError } = useSubjects();

  // Use hook instead of inline query
  const { data: homeworkList, isLoading, error: homeworkListError } = useHomeworkAssignments(tenantId, selectedClass);

  // Create homework mutation
  const createHomeworkMutation = useCreateHomeworkAssignment();

  const handleCreateHomework = () => {
    createHomeworkMutation.mutate({
        ...newHomework,
        tenant_id: tenantId!,
        assigned_by: user!.id,
        status: 'active'
    }, {
        onSuccess: () => {
            setIsCreateDialogOpen(false);
            setNewHomework({
                title: '',
                description: '',
                class_id: '',
                subject_id: '',
                due_date: format(addDays(new Date(), 3), 'yyyy-MM-dd'),
                estimated_minutes: 30,
                max_points: 10
            });
        }
    });
  };

  // Filter homework by search
  const filteredHomework = homeworkList?.filter(hw =>
    hw.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    hw.subjects?.name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Calculate stats
  const stats = {
    total: homeworkList?.length || 0,
    active: homeworkList?.filter(h => h.status === 'active').length || 0,
    dueSoon: homeworkList?.filter(h => {
      const due = new Date(h.due_date);
      const today = new Date();
      const diff = (due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24);
      return diff <= 2 && diff >= 0;
    }).length || 0,
    overdue: homeworkList?.filter(h => new Date(h.due_date) < new Date()).length || 0
  };

  const getStatusBadge = (status: string, dueDate: string) => {
    const today = new Date();
    const due = new Date(dueDate);
    
    if (status === 'closed') return <Badge variant="secondary">Closed</Badge>;
    if (due < today) return <Badge variant="destructive">Overdue</Badge>;
    
    const daysLeft = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (daysLeft <= 2) return <Badge variant="outline" sx={{ bgcolor: 'warning.light' }}>Due Soon</Badge>;
    return <Badge variant="default">Active</Badge>;
  };

  return (
    <>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <Box sx={{ flexDirection: { md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } ,  display: 'flex', flexDirection: 'column' }}>
          <div>
            <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
              <DescriptionIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
              Homework Tracker
            </Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Manage and track homework assignments
            </Box>
          </div>
          <Button onClick={() => setIsCreateDialogOpen(true)}>
            <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
            New Assignment
          </Button>
        </Box>

        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Assignments</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.total}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{stats.active}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Due Soon</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{stats.dueSoon}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Overdue</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{stats.overdue}</Box>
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
                  placeholder="Search homework..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  sx={{ pl: 5 }}
                />
              </Box>
              <Select value={selectedClass} onValueChange={setSelectedClass}>
                <SelectTrigger sx={{ width: '200px' }}>
                  <FilterListIcon sx={{ height: 16, width: 16, mr: 1 }} />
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
          </CardContent>
        </Card>

        {/* Homework List */}
        <Card>
          <CardHeader>
            <CardTitle>Assignments</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Box sx={{ textAlign: 'center', py: 4 }}>Loading...</Box>
            ) : filteredHomework?.length ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Points</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredHomework.map((hw) => (
                    <TableRow key={hw.id}>
                      <TableCell sx={{ fontWeight: 500 }}>{hw.title}</TableCell>
                      <TableCell>{hw.classes?.name || '-'}</TableCell>
                      <TableCell>{hw.subjects?.name || '-'}</TableCell>
                      <TableCell>{format(new Date(hw.due_date), 'MMM d, yyyy')}</TableCell>
                      <TableCell>{hw.max_points || '-'}</TableCell>
                      <TableCell>{getStatusBadge(hw.status, hw.due_date)}</TableCell>
                      <TableCell>
                        <Button variant="ghost" size="sm">View</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                No homework assignments found
              </Box>
            )}
          </CardContent>
        </Card>

        {/* Create Dialog */}
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogContent sx={{ maxWidth: 'lg' }}>
            <DialogHeader>
              <DialogTitle>Create Homework Assignment</DialogTitle>
              <DialogDescription>
                Assign homework to a class
              </DialogDescription>
            </DialogHeader>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div>
                <Label>Title</Label>
                <Input
                  placeholder="e.g., Math Chapter 5 Exercises"
                  value={newHomework.title}
                  onChange={(e) => setNewHomework(prev => ({ ...prev, title: e.target.value }))}
                />
              </div>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                <div>
                  <Label>Class</Label>
                  <Select 
                    value={newHomework.class_id} 
                    onValueChange={(v) => setNewHomework(prev => ({ ...prev, class_id: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select class" />
                    </SelectTrigger>
                    <SelectContent>
                      {classes?.map(cls => (
                        <SelectItem key={cls.id} value={cls.id}>{cls.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Subject</Label>
                  <Select 
                    value={newHomework.subject_id} 
                    onValueChange={(v) => setNewHomework(prev => ({ ...prev, subject_id: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select subject" />
                    </SelectTrigger>
                    <SelectContent>
                      {subjects?.map(sub => (
                        <SelectItem key={sub.id} value={sub.id}>{sub.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </Box>
              <div>
                <Label>Description</Label>
                <Textarea
                  placeholder="Instructions for the assignment..."
                  value={newHomework.description}
                  onChange={(e) => setNewHomework(prev => ({ ...prev, description: e.target.value }))}
                />
              </div>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}>
                <div>
                  <Label>Due Date</Label>
                  <Input
                    type="date"
                    value={newHomework.due_date}
                    onChange={(e) => setNewHomework(prev => ({ ...prev, due_date: e.target.value }))}
                  />
                </div>
                <div>
                  <Label>Est. Minutes</Label>
                  <Input
                    type="number"
                    value={newHomework.estimated_minutes}
                    onChange={(e) => setNewHomework(prev => ({ ...prev, estimated_minutes: parseInt(e.target.value) || 30 }))}
                  />
                </div>
                <div>
                  <Label>Max Points</Label>
                  <Input
                    type="number"
                    value={newHomework.max_points}
                    onChange={(e) => setNewHomework(prev => ({ ...prev, max_points: parseInt(e.target.value) || 10 }))}
                  />
                </div>
              </Box>
            </Box>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleCreateHomework}
                disabled={!newHomework.title || !newHomework.class_id || createHomeworkMutation.isPending}
              >
                {createHomeworkMutation.isPending ? "Creating..." : "Create Assignment"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Box>
    </>
  );
};

export default HomeworkTracker;
