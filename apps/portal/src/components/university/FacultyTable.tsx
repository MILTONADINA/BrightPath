/**
 * Faculty Table + Delete Dialog
 * Extracted from FacultyList.tsx
 */

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Faculty } from "@/lib/api/university";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";

interface FacultyTableProps {
  faculties: Faculty[];
  onEdit: (faculty: Faculty) => void;
  onDeleteClick: (id: string) => void;
}

export function FacultyTable({ faculties, onEdit, onDeleteClick }: FacultyTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Code</TableHead>
          <TableHead>Name</TableHead>
          <TableHead>Dean</TableHead>
          <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {faculties.length === 0 ? (
          <TableRow>
            <TableCell colSpan={4} sx={{ textAlign: 'center', color: 'text.secondary', py: 4 }}>
              No faculties found. Create one to get started.
            </TableCell>
          </TableRow>
        ) : (
          faculties.map((faculty: Faculty) => (
            <TableRow key={faculty.id}>
              <TableCell sx={{ fontWeight: 500 }}>{faculty.code}</TableCell>
              <TableCell>{faculty.name}</TableCell>
              <TableCell>
                {faculty.dean ? `${faculty.dean.first_name} ${faculty.dean.last_name}` : "Unassigned"}
              </TableCell>
              <TableCell sx={{ textAlign: 'right' }}>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onEdit(faculty)}
                  aria-label={`Edit ${faculty.name}`}
                >
                  <EditIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onDeleteClick(faculty.id)}
                  aria-label={`Delete ${faculty.name}`}
                >
                  <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                </Button>
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
}

interface FacultyDeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  facultyName: string;
  isPending: boolean;
  onConfirm: () => void;
}

export function FacultyDeleteDialog({
  open,
  onOpenChange,
  facultyName,
  isPending,
  onConfirm,
}: FacultyDeleteDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirm Deletion</DialogTitle>
          <DialogDescription>
            Are you sure you want to delete <strong>{facultyName || "this faculty"}</strong>?
            This will also delete all associated departments. This action cannot be undone.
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
            {isPending ? "Deleting..." : "Delete Faculty"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
