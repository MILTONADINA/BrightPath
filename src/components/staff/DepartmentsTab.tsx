import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Plus, Pencil, Trash2, UserCog } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useDepartments } from "@/hooks/useDepartments";
import { CreateDepartmentDialog } from "./DepartmentDialog";
import { DepartmentPresetsWizard } from "./DepartmentPresetsWizard";
import { AssignHODDialog } from "./AssignHODDialog";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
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
  const { data: departments = [], isLoading } = useDepartments();
  const queryClient = useQueryClient();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isPresetsWizardOpen, setIsPresetsWizardOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState<any>(null);
  const [deletingDepartment, setDeletingDepartment] = useState<any>(null);
  const [assigningHODDept, setAssigningHODDept] = useState<any>(null);

  // Show presets wizard on first visit if no departments exist
  useEffect(() => {
    if (!isLoading && departments.length === 0) {
      setIsPresetsWizardOpen(true);
    }
  }, [isLoading, departments.length]);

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
          <h3 className="text-lg font-medium">Departments</h3>
          <p className="text-sm text-muted-foreground">
            Manage school departments and organizational structure
          </p>
        </div>
        <div className="flex gap-2">
          {departments.length > 0 && (
            <Button
              variant="outline"
              onClick={() => setIsPresetsWizardOpen(true)}
            >
              Add from Presets
            </Button>
          )}
          <Button onClick={() => setIsCreateDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            New Department
          </Button>
        </div>
      </div>

      {departments.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed rounded-lg">
          <p className="text-muted-foreground mb-4">
            No departments found. Use presets to quickly add departments for your institution level.
          </p>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Code</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>HOD</TableHead>
              <TableHead>Tags</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {departments.map((dept) => (
              <TableRow key={dept.id}>
                <TableCell className="font-medium">{dept.name}</TableCell>
                <TableCell>
                  <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                    {dept.code}
                  </code>
                </TableCell>
                <TableCell>
                  <Badge variant={dept.type === "academic" ? "default" : "secondary"}>
                    {dept.type}
                  </Badge>
                </TableCell>
                <TableCell>
                  {dept.hod_id ? (
                    <span className="text-sm">Assigned</span>
                  ) : (
                    <span className="text-sm text-muted-foreground">Not assigned</span>
                  )}
                </TableCell>
                <TableCell>
                  {dept.tags && dept.tags.length > 0 ? (
                    <div className="flex gap-1 flex-wrap">
                      {dept.tags.map((tag) => (
                        <Badge key={tag} variant="outline" className="text-xs">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    "-"
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setAssigningHODDept({
                          id: dept.id,
                          name: dept.name,
                          hod_id: dept.hod_id,
                        })
                      }
                      title="Assign/Change HOD"
                    >
                      <UserCog className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingDepartment(dept);
                        setIsCreateDialogOpen(true);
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
            ))}
          </TableBody>
        </Table>
      )}

      <DepartmentPresetsWizard
        open={isPresetsWizardOpen}
        onOpenChange={setIsPresetsWizardOpen}
      />

      <CreateDepartmentDialog
        open={isCreateDialogOpen}
        onOpenChange={(open) => {
          setIsCreateDialogOpen(open);
          if (!open) setEditingDepartment(null);
        }}
        department={editingDepartment}
      />

      <AssignHODDialog
        open={!!assigningHODDept}
        onOpenChange={(open) => !open && setAssigningHODDept(null)}
        department={assigningHODDept}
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
