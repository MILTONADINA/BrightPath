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
    if (daysLeft <= 2) return <Badge variant="outline" className="bg-yellow-50">Due Soon</Badge>;
    return <Badge variant="default">Active</Badge>;
  };

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              <DescriptionIcon className="h-8 w-8 text-blue-500" />
              Homework Tracker
            </h1>
            <p className="text-muted-foreground">
              Manage and track homework assignments
            </p>
          </div>
          <Button onClick={() => setIsCreateDialogOpen(true)}>
            <AddIcon className="mr-2 h-4 w-4" />
            New Assignment
          </Button>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Assignments</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Active</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.active}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Due Soon</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{stats.dueSoon}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Overdue</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">{stats.overdue}</div>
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
                  placeholder="Search homework..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Select value={selectedClass} onValueChange={setSelectedClass}>
                <SelectTrigger className="w-[200px]">
                  <FilterListIcon className="h-4 w-4 mr-2" />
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
          </CardContent>
        </Card>

        {/* Homework List */}
        <Card>
          <CardHeader>
            <CardTitle>Assignments</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8">Loading...</div>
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
                      <TableCell className="font-medium">{hw.title}</TableCell>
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
              <div className="text-center py-8 text-muted-foreground">
                No homework assignments found
              </div>
            )}
          </CardContent>
        </Card>

        {/* Create Dialog */}
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Create Homework Assignment</DialogTitle>
              <DialogDescription>
                Assign homework to a class
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Title</Label>
                <Input
                  placeholder="e.g., Math Chapter 5 Exercises"
                  value={newHomework.title}
                  onChange={(e) => setNewHomework(prev => ({ ...prev, title: e.target.value }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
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
              </div>
              <div>
                <Label>Description</Label>
                <Textarea
                  placeholder="Instructions for the assignment..."
                  value={newHomework.description}
                  onChange={(e) => setNewHomework(prev => ({ ...prev, description: e.target.value }))}
                />
              </div>
              <div className="grid grid-cols-3 gap-4">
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
              </div>
            </div>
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
      </div>
    </>
  );
};

export default HomeworkTracker;
