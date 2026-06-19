import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PersonIcon from "@mui/icons-material/Person";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useStaffAssignments, useRemoveSubjectAssignment, useStaff } from "@/hooks/queries/useStaff";
import { CreateAssignmentDialog } from "./AssignmentDialog";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { useAuth } from "@/contexts/AuthContext";
import { Box } from "@mui/material";

export function TeacherAssignmentsTab() {
  const [teacherFilter, setTeacherFilter] = useState<string>("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });

  const { profile } = useAuth();
  // Default to current user if no filter selected, or the selected filter
  const targetStaffId = teacherFilter && teacherFilter !== 'all' ? teacherFilter : profile?.id || "";
  
  const { data: assignments, isLoading } = useStaffAssignments(targetStaffId);
  const { data: teachers } = useStaff();
  const deleteMutation = useRemoveSubjectAssignment();

  // The /staff/:id/assignments backend route returns subject_assignments with
  // include:{subjects,classes} ONLY — there is NO `staff` relation on the row,
  // so the old `assignment.staff?.users?.profiles?.full_name` was always
  // undefined and the Teacher column rendered "—" for every row. The staff name
  // lives on the already-loaded teachers list (include:{users,profiles}, name at
  // staff.profiles.full_name — a sibling of users). Resolve it by staff_id.
  const teacherNameById = new Map<string, string>(
    (teachers ?? []).map((t: { id: string; profiles?: { full_name?: string }; staff_number?: string }) => [
      t.id,
      t.profiles?.full_name || t.staff_number || "—",
    ]),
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
                {teachers?.map((teacher: unknown) => (
                  <SelectItem key={teacher.id} value={teacher.id}>
                    {teacher.profiles?.full_name || "Unknown"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          {/* Assignments Table */}
          {isLoading ? (
            <div>Loading assignments...</div>
          ) : !assignments || assignments.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6, borderRadius: 2, border: 2, borderStyle: 'dashed', borderColor: 'divider' }}>
              <MenuBookIcon sx={{ height: 48, width: 48, color: 'text.secondary', mx: 'auto', mb: 2 }} />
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
                  <TableHead>Primary</TableHead>
                  <TableHead>Assigned</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignments.map((assignment: unknown) => (
                  <TableRow key={assignment.id}>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <PersonIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                        {teacherNameById.get(assignment.staff_id) || assignment.staff?.profiles?.full_name || "—"}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>{assignment.courses?.name || "N/A"}</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {assignment.courses?.code || "N/A"}
                        </Box>
                      </div>
                    </TableCell>
                    <TableCell>{assignment.class_sections?.name || "N/A"}</TableCell>
                    <TableCell>
                      <Badge variant={assignment.is_primary ? "default" : "outline"}>
                        {assignment.is_primary ? "Primary" : "Secondary"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {new Date(assignment.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(assignment.id)}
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

      <CreateAssignmentDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
      />

      <ConfirmationDialog
        open={deleteConfirmation.open}
        onOpenChange={(open) => setDeleteConfirmation({ open, id: deleteConfirmation.id })}
        title="Remove Teacher Assignment"
        description="Are you sure you want to remove this teacher assignment? This action cannot be undone."
        confirmText="Remove"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={confirmDelete}
      />
    </>
  );
}
