import { useDepartments } from "@/hooks/useDepartments";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Plus, Pencil, Trash2, UserPlus, Users, BookOpen, AlertTriangle } from "lucide-react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { toast } from "sonner";
import { DepartmentPresetsWizard } from "./DepartmentPresetsWizard";
import { CreateDepartmentDialog } from "./DepartmentDialog";
import { AssignHODDialog } from "./AssignHODDialog";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function DepartmentsTab() {
  const { data: departments, isLoading } = useDepartments();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [showPresetsWizard, setShowPresetsWizard] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState<any>(null);
  const [deletingDepartment, setDeletingDepartment] = useState<any>(null);
  const [assigningHOD, setAssigningHOD] = useState<any>(null);

  // Get enhanced stats for each department
  const { data: departmentStats } = useQuery({
    queryKey: ["department-stats-all", departments?.map(d => d.id)],
    queryFn: async () => {
      if (!departments || departments.length === 0) return {};

      const stats: Record<string, unknown> = {};

      for (const dept of departments) {
        // Staff count
        const { count: staffCount } = await supabase
          .from("staff_departments")
          .select("*", { count: "exact", head: true })
          .eq("department_id", dept.id);

        // Courses count
        const { count: coursesCount } = await supabase
          .from("courses")
          .select("*", { count: "exact", head: true })
          .eq("department_id", dept.id);

        stats[dept.id] = {
          staffCount: staffCount || 0,
          coursesCount: coursesCount || 0,
        };
      }

      return stats;
    },
    enabled: !!departments && departments.length > 0,
  });

  // Check for orphaned HODs
  const { data: orphanedHODsCount } = useQuery({
    queryKey: ["orphaned-hods-count"],
    queryFn: async () => {
      const { count } = await supabase
        .from("user_roles")
        .select("*", { count: "exact", head: true })
        .eq("role", "hod")
        .is("department_id", null);

      return count || 0;
    },
  });

  // Show presets wizard on first visit if no departments exist
  useEffect(() => {
    if (!isLoading && departments && departments.length === 0) {
      setShowPresetsWizard(true);
    }
  }, [isLoading, departments]);

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("departments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["departments"] });
      toast.success("Department deleted successfully");
      setDeletingDepartment(null);
    },
    onError: (error: Error) => {
      toast.error("Failed to delete department", {
        description: error.message,
      });
    },
  });

  if (isLoading) {
    return <div className="p-4">Loading departments...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Departments</h2>
          <p className="text-muted-foreground">
            Manage academic and administrative departments
          </p>
        </div>
        <div className="flex gap-2">
          {orphanedHODsCount && orphanedHODsCount > 0 && (
            <Button 
              variant="outline" 
              onClick={() => navigate("/principal/hod-audit")}
              className="border-warning text-warning hover:bg-warning/10"
            >
              <AlertTriangle className="h-4 w-4 mr-2" />
              Fix {orphanedHODsCount} Orphaned HOD{orphanedHODsCount > 1 ? 's' : ''}
            </Button>
          )}
          <Button onClick={() => setShowCreateDialog(true)}>
            <Plus className="h-4 w-4 mr-2" />
            New Department
          </Button>
        </div>
      </div>

      {!departments || departments.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed rounded-lg">
          <p className="text-muted-foreground mb-4">
            No departments found. Use presets to quickly add common departments.
          </p>
          <Button onClick={() => setShowPresetsWizard(true)}>
            Add from Presets
          </Button>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Code</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>HOD</TableHead>
              <TableHead>Staff</TableHead>
              <TableHead>Courses</TableHead>
              <TableHead>Tags</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {departments.map((dept: unknown) => {
              const stats = departmentStats?.[dept.id] || { staffCount: 0, coursesCount: 0 };
              
              return (
                <TableRow key={dept.id}>
                  <TableCell className="font-medium">{dept.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{dept.code}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={(dept.type || 'academic') === 'academic' ? 'default' : 'secondary'}>
                      {dept.type || 'academic'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {dept.hod_id ? (
                      <span className="text-sm text-muted-foreground flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        Assigned
                      </span>
                    ) : (
                      <span className="text-sm text-warning flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" />
                        Not assigned
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1 text-sm">
                      <Users className="h-3 w-3 text-muted-foreground" />
                      {stats.staffCount}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1 text-sm">
                      <BookOpen className="h-3 w-3 text-muted-foreground" />
                      {stats.coursesCount}
                    </div>
                  </TableCell>
                  <TableCell>
                    {dept.tags && dept.tags.length > 0 ? (
                      <div className="flex gap-1 flex-wrap">
                        {dept.tags.map((tag: string) => (
                          <Badge key={tag} variant="outline" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="text-sm text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setAssigningHOD(dept)}
                        title="Assign/Change HOD"
                      >
                        <UserPlus className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingDepartment(dept);
                          setShowCreateDialog(true);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeletingDepartment(dept)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <DepartmentPresetsWizard
        open={showPresetsWizard}
        onOpenChange={setShowPresetsWizard}
      />

      <CreateDepartmentDialog
        open={showCreateDialog}
        onOpenChange={(open) => {
          setShowCreateDialog(open);
          if (!open) setEditingDepartment(null);
        }}
        department={editingDepartment}
      />

      <AssignHODDialog
        open={!!assigningHOD}
        onOpenChange={(open) => !open && setAssigningHOD(null)}
        department={assigningHOD}
      />

      <AlertDialog
        open={!!deletingDepartment}
        onOpenChange={(open) => !open && setDeletingDepartment(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Department?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the department "{deletingDepartment?.name}".
              This may affect related courses and assignments.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingDepartment && deleteMutation.mutate(deletingDepartment.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
