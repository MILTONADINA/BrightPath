import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import type { Department } from "@/lib/api/university";

interface DepartmentTableProps {
  departments: Department[];
  onEdit: (dept: Department) => void;
  onDeleteClick: (id: string) => void;
  readOnly?: boolean;
}

export function DepartmentTable({ departments, onEdit, onDeleteClick, readOnly = false }: DepartmentTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Code</TableHead>
          <TableHead>Name</TableHead>
          <TableHead>Faculty</TableHead>
          <TableHead>Chair</TableHead>
          {!readOnly && <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {departments.length === 0 ? (
          <TableRow>
            <TableCell colSpan={readOnly ? 4 : 5} sx={{ textAlign: 'center', color: 'text.secondary', py: 4 }}>
              {readOnly ? "No departments found." : "No departments found. Create one to get started."}
            </TableCell>
          </TableRow>
        ) : (
          departments.map((dept: Department) => (
            <TableRow key={dept.id}>
              <TableCell sx={{ fontWeight: 500 }}>{dept.code}</TableCell>
              <TableCell>{dept.name}</TableCell>
              <TableCell>{dept.faculty?.name || "-"}</TableCell>
              <TableCell>
                {dept.chair ? `${dept.chair.first_name} ${dept.chair.last_name}` : "Unassigned"}
              </TableCell>
              {!readOnly && <TableCell sx={{ textAlign: 'right' }}>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onEdit(dept)}
                  aria-label={`Edit ${dept.name}`}
                >
                  <EditIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onDeleteClick(dept.id)}
                  aria-label={`Delete ${dept.name}`}
                >
                  <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                </Button>
              </TableCell>}
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
}

interface DeleteConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  departmentName: string;
  isPending: boolean;
  onConfirm: () => void;
}

export function DeleteConfirmDialog({ open, onOpenChange, departmentName, isPending, onConfirm }: DeleteConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirm Deletion</DialogTitle>
          <DialogDescription>
            Are you sure you want to delete <strong>{departmentName}</strong>?
            This action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            aria-label="Cancel deletion"
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={isPending}
          >
            {isPending ? "Deleting..." : "Delete Department"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
