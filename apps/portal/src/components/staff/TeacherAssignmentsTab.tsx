import { useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import PersonIcon from '@mui/icons-material/Person';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  useStaffAssignments,
  useAllStaffAssignments,
  useRemoveSubjectAssignment,
  useAllStaff,
} from '@/hooks/queries/useStaff';
import { CreateAssignmentDialog } from './AssignmentDialog';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { Box } from '@mui/material';
import { ErrorState } from '@/components/shared/ErrorState';
import type { StaffAssignment } from '@/lib/api/staff';

export function TeacherAssignmentsTab() {
  const [teacherFilter, setTeacherFilter] = useState<string>('');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    open: boolean;
    id: string | null;
  }>({ open: false, id: null });

  const selectedStaffId = teacherFilter && teacherFilter !== 'all' ? teacherFilter : '';
  const selectedQuery = useStaffAssignments(selectedStaffId);
  const teachersQuery = useAllStaff();
  const allQuery = useAllStaffAssignments(teachersQuery.data);
  const activeQuery = selectedStaffId ? selectedQuery : allQuery;
  const assignments = activeQuery.data;
  const teachers = teachersQuery.data;
  const deleteMutation = useRemoveSubjectAssignment();

  // The /staff/:id/assignments backend route returns subject_assignments rows
  // with include:{subjects,classes} ONLY — there is NO `staff`/`courses`/
  // `class_sections` relation and no is_primary column. The teacher is
  // identified by teacher_user_id (matches staff.user_id, not staff.id), so
  // resolve the name from the already-loaded teachers list keyed by user_id;
  // the name lives at staff.profiles.full_name.
  const teacherNameByUserId = new Map<string, string>(
    (teachers ?? []).map(
      (t: { user_id: string; profiles?: { full_name?: string }; staff_number?: string }) => [
        t.user_id,
        t.profiles?.full_name || t.staff_number || '—',
      ]
    )
  );

  const handleDelete = async (id: string) => {
    setDeleteConfirmation({ open: true, id });
  };

  const confirmDelete = async () => {
    if (deleteConfirmation.id) {
      await deleteMutation.mutateAsync(deleteConfirmation.id);
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <CardTitle>Teacher Course Assignments</CardTitle>
            <Button onClick={() => setIsCreateDialogOpen(true)}>
              <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Assign Teacher
            </Button>
          </Box>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* Filter */}
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Select value={teacherFilter} onValueChange={setTeacherFilter}>
              <SelectTrigger sx={{ width: '300px' }}>
                <SelectValue placeholder="All Teachers" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Teachers</SelectItem>
                {teachers?.map((teacher) => (
                  <SelectItem key={teacher.id} value={teacher.id}>
                    {teacher.profiles?.full_name || 'Unknown'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          {/* Assignments Table */}
          {teachersQuery.error ? (
            <ErrorState
              error={teachersQuery.error}
              title="Failed to load teachers"
              retry={() => {
                void teachersQuery.refetch();
              }}
            />
          ) : activeQuery.error ? (
            <ErrorState
              error={activeQuery.error}
              title="Failed to load teacher assignments"
              retry={() => {
                void activeQuery.refetch();
              }}
            />
          ) : teachersQuery.isLoading || activeQuery.isLoading ? (
            <Box>Loading assignments...</Box>
          ) : !assignments || assignments.length === 0 ? (
            <Box
              sx={{
                textAlign: 'center',
                py: 6,
                borderRadius: 2,
                border: 2,
                borderStyle: 'dashed',
                borderColor: 'divider',
              }}
            >
              <MenuBookIcon
                sx={{ height: 48, width: 48, color: 'text.secondary', mx: 'auto', mb: 2 }}
              />
              <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>
                No teacher assignments found. Assign teachers to courses to get started.
              </Box>
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Assign Teacher
              </Button>
            </Box>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Teacher</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Assigned</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignments.map((assignment: StaffAssignment) => (
                  <TableRow key={assignment.id}>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <PersonIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                        {teacherNameByUserId.get(assignment.teacher_user_id) || '—'}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>
                          {assignment.subjects?.name || 'N/A'}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {assignment.subjects?.code || 'N/A'}
                        </Box>
                      </div>
                    </TableCell>
                    <TableCell>{assignment.classes?.name || 'N/A'}</TableCell>
                    <TableCell>{new Date(assignment.created_at).toLocaleDateString()}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => { void handleDelete(assignment.id); /* handleDelete only opens the confirm dialog; the delete runs in confirmDelete, whose errors ConfirmationDialog catches and reports */ }}
                        aria-label="Delete assignment"
                      >
                        <DeleteIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <CreateAssignmentDialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen} />

      <ConfirmationDialog
        open={deleteConfirmation.open}
        onOpenChange={(open) => setDeleteConfirmation({ open, id: deleteConfirmation.id })}
        title="Remove Teacher Assignment"
        description="Are you sure you want to remove this teacher assignment? This action cannot be undone."
        confirmText="Remove"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={confirmDelete}
        errorReported
      />
    </>
  );
}
