import React, { useState } from 'react';

import AddIcon from "@mui/icons-material/Add";

import DescriptionIcon from "@mui/icons-material/Description";
import FilterListIcon from "@mui/icons-material/FilterList";

import SearchIcon from "@mui/icons-material/Search";

import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useClasses } from '@/hooks/useClasses';
import { useSubjects } from '@/hooks/useSubjectCatalog';
import { useHomeworkAssignments, useCreateHomeworkAssignment } from '@/hooks/useTeacher';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

import Box from "@mui/material/Box";
import { CreateHomeworkDialog } from "./CreateHomeworkDialog";
import { ErrorState } from '@/components/shared/ErrorState';
import { formatDbDate } from '@/lib/db-calendar-date';
import { calendarDayDistance, isPastDueDay, tenantToday } from '@/lib/date/tenant-day';
import { useTenantConfig } from '@/hooks/useTenantConfig';

function addCalendarDays(day: string, amount: number): string { // justified: amount is a calendar-day count, not money.
  const value = new Date(`${day}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
}

const HomeworkTracker: React.FC = () => {
  // `tenantId` is not a member of AuthContext — the destructure yielded
  // `undefined`, every `enabled: !!tenantId` query stayed disabled, and the
  // tiles rendered 0 with no spinner and no error. The context exposes
  // getCurrentTenantId().
  const { user, getCurrentTenantId } = useAuth();
  const { locale } = useTenantConfig();
  const today = tenantToday(locale.timezone);
  const defaultDueDate = addCalendarDays(today, 3);
  const tenantId = getCurrentTenantId() ?? undefined;
  const _queryClient = useQueryClient();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [newHomework, setNewHomework] = useState({
    title: '',
    description: '',
    class_id: '',
    subject_id: '',
    due_date: defaultDueDate,
    estimated_minutes: 30,
    max_points: 10
  });

  // Use existing hooks instead of inline queries
  const { classes, error: classesError } = useClasses();
  const { data: subjects, error: subjectsError, refetch: refetchSubjects } = useSubjects();

  // Use hook instead of inline query. The 'all' UI sentinel must map to
  // undefined so the API omits ?classId — otherwise the backend filters
  // class_id='all' literally and the Assignments table is always empty.
  const { data: homeworkList, isLoading, error: homeworkError, refetch: refetchHomework } = useHomeworkAssignments(
    tenantId,
    selectedClass === 'all' ? undefined : selectedClass,
  );

  // Create homework mutation
  const createHomeworkMutation = useCreateHomeworkAssignment();

  const handleCreateHomework = () => {
    if (!tenantId || !user?.id) {
      return;
    }
    // R100: backend CreateHomeworkDto requires subject_id (@IsUUID); guard so an
    // empty Subject can't 400 (defense-in-depth behind the disabled submit).
    if (!newHomework.title || !newHomework.class_id || !newHomework.subject_id) {
      toast.error('Please fill in title, class, and subject');
      return;
    }
    createHomeworkMutation.mutate({
        title: newHomework.title,
        description: newHomework.description || undefined,
        class_id: newHomework.class_id,
        subject_id: newHomework.subject_id,
        due_date: newHomework.due_date || undefined,
    }, {
        onSuccess: () => {
            setIsCreateDialogOpen(false);
            setNewHomework({
                title: '',
                description: '',
                class_id: '',
                subject_id: '',
                due_date: defaultDueDate,
                estimated_minutes: 30,
                max_points: 10
            });
        }
    });
  };

  // GET /teacher/homework returns bare lms_assignments rows (class_id /
  // subject_id, no joined relations), so names resolve from the loaded lists.
  const className = (id: string) => classes?.find(c => c.id === id)?.name;
  const subjectName = (id: string) => subjects?.find(s => s.id === id)?.name;

  // Filter homework by search
  const filteredHomework = homeworkList?.filter(hw =>
    hw.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    subjectName(hw.subject_id)?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Calculate stats
  const stats = {
    total: homeworkList?.length || 0,
    active: homeworkList?.filter(h => !isPastDueDay(h.due_date, today)).length || 0,
    dueSoon: homeworkList?.filter(h => {
      const diff = calendarDayDistance(today, h.due_date);
      return diff <= 2 && diff >= 0;
    }).length || 0,
    overdue: homeworkList?.filter(h => isPastDueDay(h.due_date, today)).length || 0
  };

  // The homework row carries no open/closed status; the badge derives from the due day.
  const getStatusBadge = (dueDate: string | undefined) => {
    if (isPastDueDay(dueDate, today)) return <Badge variant="destructive">Overdue</Badge>;
    
    const daysLeft = calendarDayDistance(today, dueDate);
    if (daysLeft <= 2) return <Badge variant="outline" sx={{ bgcolor: 'warning.light' }}>Due Soon</Badge>;
    return <Badge variant="default">Active</Badge>;
  };

  const readError = classesError || subjectsError || homeworkError;
  // INV-TRUTH-001: failed dependencies cannot render as zero assignments or empty selectors.
  if (readError) return <ErrorState error={readError} retry={() => { void Promise.all([_queryClient.refetchQueries({ queryKey: ['classes'] }), refetchSubjects(), refetchHomework()]); }} />;

  return (
    <>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, letterSpacing: '-0.015em', display: 'flex', alignItems: 'center', gap: 1 }}>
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
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2 }}>
              <Box sx={{ flex: 1, position: 'relative' }}>
                <SearchIcon sx={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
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
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredHomework.map((hw) => (
                    <TableRow key={hw.id}>
                      <TableCell sx={{ fontWeight: 500 }}>{hw.title}</TableCell>
                      <TableCell>{className(hw.class_id) || '-'}</TableCell>
                      <TableCell>{subjectName(hw.subject_id) || '-'}</TableCell>
                      <TableCell>{formatDbDate(hw.due_date, 'MMM d, yyyy')}</TableCell>
                      <TableCell>{getStatusBadge(hw.due_date)}</TableCell>
                      <TableCell>
                        <Button variant="ghost" size="sm" disabled title="Homework details coming soon" aria-label="View homework (coming soon)">View</Button>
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
        <CreateHomeworkDialog
          open={isCreateDialogOpen}
          onOpenChange={setIsCreateDialogOpen}
          newHomework={newHomework}
          setNewHomework={setNewHomework}
          onSubmit={handleCreateHomework}
          isPending={createHomeworkMutation.isPending}
          classes={classes}
          subjects={subjects}
        />
      </Box>
    </>
  );
};

export default HomeworkTracker;
