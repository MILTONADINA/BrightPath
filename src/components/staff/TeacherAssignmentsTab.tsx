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
          <div className="flex items-center justify-between">
            <CardTitle>Teacher Course Assignments</CardTitle>
            <Button onClick={() => setIsCreateDialogOpen(true)}>
              <AddIcon className="mr-2 h-4 w-4" />
              Assign Teacher
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filter */}
          <div className="flex gap-4">
            <Select value={teacherFilter} onValueChange={setTeacherFilter}>
              <SelectTrigger className="w-[300px]">
                <SelectValue placeholder="All Teachers" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Teachers</SelectItem>
                {teachers?.map((teacher: unknown) => (
                  <SelectItem key={teacher.id} value={teacher.id}>
                    {teacher.users?.profiles?.full_name || "Unknown"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Assignments Table */}
          {isLoading ? (
            <div>Loading assignments...</div>
          ) : !assignments || assignments.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed rounded-lg">
              <MenuBookIcon className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground mb-4">
                No teacher assignments found. Assign teachers to courses to get started.
              </p>
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <AddIcon className="mr-2 h-4 w-4" />
                Assign Teacher
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Teacher</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Primary</TableHead>
                  <TableHead>Assigned</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignments.map((assignment: unknown) => (
                  <TableRow key={assignment.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <PersonIcon className="h-4 w-4 text-muted-foreground" />
                        {assignment.staff?.users?.profiles?.full_name || "—"}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium">{assignment.courses?.name || "N/A"}</p>
                        <p className="text-sm text-muted-foreground">
                          {assignment.courses?.code || "N/A"}
                        </p>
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
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(assignment.id)}
                        aria-label="Delete assignment"
                      >
                        <DeleteIcon className="h-4 w-4" aria-hidden="true" />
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
