import { useDepartmentPage } from "@/hooks/useDepartments";
import Box from "@mui/material/Box";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import WarningIcon from "@mui/icons-material/Warning";
import type { Department } from "@/hooks/useDepartments";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { fetchDepartmentStatsBulk, fetchOrphanedHODsCount, deleteDepartment as deleteDepartmentApi } from "@/lib/api/staff";
import { DepartmentPresetsWizard } from "./DepartmentPresetsWizard";
import { CreateDepartmentDialog } from "./DepartmentDialog";
import { AssignHODDialog } from "./AssignHODDialog";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { prodConsole } from "@/lib/production-logger";
import { ErrorState } from "@/components/shared/ErrorState";
import Pagination from "@mui/material/Pagination";

export function DepartmentsTab() {
  const [page, setPage] = useState(1);
  const { data: departmentPage, isLoading, error: departmentsError, refetch: refetchDepartments } = useDepartmentPage(page);
  const departments = departmentPage?.data;
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [showPresetsWizard, setShowPresetsWizard] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(
    null
  );
  const [deletingDepartment, setDeletingDepartment] =
    useState<Department | null>(null);
  const [assigningHOD, setAssigningHOD] = useState<Department | null>(null);

  // Get enhanced stats for each department
  const { data: departmentStats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useQuery({
    queryKey: ["department-stats-all", departments?.map((d) => d.id)],
    queryFn: async () => {
      if (!departments || departments.length === 0) return {};
      const departmentIds = departments.map((d) => d.id);
      return await fetchDepartmentStatsBulk(departmentIds);
    },
    enabled: !!departments && departments.length > 0,
    staleTime: 5 * 60 * 1000,
  });

  // Check for orphaned HODs
  const { data: orphanedHODsCount, error: orphanedError, refetch: refetchOrphaned } = useQuery({
    queryKey: ["orphaned-hods-count"],
    queryFn: () => fetchOrphanedHODsCount(),
  });

  // Show presets wizard on first visit if no departments exist
  useEffect(() => {
    if (!isLoading && departmentPage?.meta.total === 0) {
      setShowPresetsWizard(true);
    }
  }, [isLoading, departmentPage?.meta.total]);

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await deleteDepartmentApi(id);
    },
    onSuccess: () => {
      toast.success("Department deleted successfully");
      setDeletingDepartment(null);
      return queryClient.invalidateQueries({ queryKey: ["departments"] });
    },
    onError: (error: Error) => {
      prodConsole.error("Error deleting department:", error);
      toast.error("Failed to delete department", {
        description: error.message,
      });
    },
  });

  if (isLoading) {
    return <Box sx={{ p: 2 }}>Loading departments...</Box>;
  }

  // INV-TRUTH-001: failed department, stats, and HOD-audit reads must render
  // before the genuine empty table or any zero-count fallback.
  const readError = departmentsError ?? statsError ?? orphanedError;
  if (readError) return <ErrorState error={readError} title="Failed to load departments" retry={() => { void refetchDepartments(); void refetchStats(); void refetchOrphaned(); }} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Box component="h2" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>Departments</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage academic and administrative departments
          </Box>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          {orphanedHODsCount && orphanedHODsCount > 0 && (
            <Button
              variant="outline"
              onClick={() => { void navigate("/principal/hod-audit"); /* navigate result is handled by the router */ }}
              sx={{ color: 'warning.main', borderColor: 'warning.main', '&:hover': { bgcolor: 'warning.light', opacity: 0.85 } }}
            >
              <WarningIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Fix {orphanedHODsCount} Orphaned HOD
              {orphanedHODsCount > 1 ? "s" : ""}
            </Button>
          )}
          <Button onClick={() => setShowCreateDialog(true)}>
            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
            New Department
          </Button>
        </Box>
      </Box>

      {!departments || departments.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 6, borderRadius: 2, border: 2, borderStyle: 'dashed', borderColor: 'divider' }}>
          <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>
            No departments found. Use presets to quickly add common departments.
          </Box>
          <Button onClick={() => setShowPresetsWizard(true)}>
            Add from Presets
          </Button>
        </Box>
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
              <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {departments.map((dept) => {
              const stats = departmentStats?.[dept.id];
              const unavailable = statsLoading ? "Loading…" : "Unavailable";

              return (
                <TableRow key={dept.id}>
                  <TableCell sx={{ fontWeight: 500 }}>{dept.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{dept.code}</Badge>
                  </TableCell>
                  <TableCell>
                    <Box component="span" sx={{ color: 'text.secondary' }}>-</Box>
                  </TableCell>
                  <TableCell>
                    {dept.head_id ? (
                      <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <PeopleIcon sx={{ height: 12, width: 12 }} />
                        Assigned
                      </Box>
                    ) : (
                      <Box component="span" sx={{ fontSize: '0.875rem', color: 'warning.main', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <WarningIcon sx={{ height: 12, width: 12 }} />
                        Not assigned
                      </Box>
                    )}
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.875rem' }}>
                      <PeopleIcon sx={{ height: 12, width: 12, color: 'text.secondary' }} />
                      {stats?.staffCount ?? unavailable}
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.875rem' }}>
                      <MenuBookIcon sx={{ height: 12, width: 12, color: 'text.secondary' }} />
                      {stats?.coursesCount ?? unavailable}
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>-</Box>
                  </TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setAssigningHOD(dept)}
                        aria-label="Assign or change Head of Department"
                        title="Assign/Change HOD"
                      >
                        <PersonAddIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingDepartment(dept);
                          setShowCreateDialog(true);
                        }}
                        aria-label={`Edit ${dept.name} department`}
                        title="Edit department"
                      >
                        <EditIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeletingDepartment(dept)}
                        aria-label={`Delete ${dept.name} department`}
                        title="Delete department"
                      >
                        <DeleteIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                    </Box>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      {(departmentPage?.meta.total ?? 0) > (departmentPage?.meta.limit ?? 25) && (
        <Pagination
          page={page}
          count={Math.ceil((departmentPage?.meta.total ?? 0) / (departmentPage?.meta.limit ?? 25))}
          onChange={(_, value) => setPage(value)}
          sx={{ alignSelf: 'center' }}
        />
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
        department={editingDepartment || undefined}
      />

      <AssignHODDialog
        open={!!assigningHOD}
        onOpenChange={(open) => !open && setAssigningHOD(null)}
        department={
          assigningHOD
            ? {
                id: assigningHOD.id,
                name: assigningHOD.name,
                head_id: assigningHOD.head_id,
              }
            : null
        }
      />

      <AlertDialog
        open={!!deletingDepartment}
        onOpenChange={(open) => !open && setDeletingDepartment(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Department?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the department "
              {deletingDepartment?.name}". This may affect related courses and
              assignments.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                deletingDepartment &&
                deleteMutation.mutate(deletingDepartment.id)
              }
              sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Box>
  );
}
