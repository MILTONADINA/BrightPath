import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import AddIcon from "@mui/icons-material/Add";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { programTypes } from "@/components/admin/ProgramDialog.constants";
import type { ProgramDetail } from "@/hooks/useProgramsManagement";
import Box from "@mui/material/Box";

interface ProgramsTableProps {
  programs: ProgramDetail[];
  enrollmentCounts: Record<string, number> | undefined;
  onEdit: (program: ProgramDetail) => void;
  onDelete: (program: ProgramDetail) => void;
  onCreate: () => void;
}

const getTypeBadgeVariant = (type: string) => {
  switch (type) {
    case "doctorate":
    case "masters":
      return "default";
    case "bachelors":
      return "secondary";
    default:
      return "outline";
  }
};

export function ProgramsTable({ programs, enrollmentCounts, onEdit, onDelete, onCreate }: ProgramsTableProps) {
  if (!programs || programs.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
        <SchoolIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
        <p>No programs found</p>
        <Button variant="outline" sx={{ mt: 2 }} onClick={onCreate}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Create Your First Program
        </Button>
      </Box>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Code</TableHead>
          <TableHead>Name</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Duration</TableHead>
          <TableHead>Enrollments</TableHead>
          <TableHead>Status</TableHead>
          <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {programs.map((program) => (
          <TableRow key={program.id}>
            <TableCell sx={{ fontWeight: 500 }}>{program.program_code}</TableCell>
            <TableCell>
              <div>
                <p>{program.program_name}</p>
                {program.faculty && (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{program.faculty}</Box>
                )}
              </div>
            </TableCell>
            <TableCell>
              <Badge variant={getTypeBadgeVariant(program.program_type)}>
                {programTypes.find((t) => t.value === program.program_type)?.label || program.program_type}
              </Badge>
            </TableCell>
            <TableCell>{program.duration_years} years</TableCell>
            <TableCell>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                {enrollmentCounts?.[program.id] || 0}
              </Box>
            </TableCell>
            <TableCell>
              <Badge variant={program.is_active ? "default" : "secondary"}>
                {program.is_active ? "Active" : "Inactive"}
              </Badge>
            </TableCell>
            <TableCell sx={{ textAlign: 'right' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1 }}>
                <Button size="sm" variant="ghost" aria-label={`Edit ${program.program_name}`} onClick={() => onEdit(program)}>
                  <EditIcon sx={{ height: 16, width: 16 }} />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Delete ${program.program_name}`}
                  sx={{ color: 'error.main', '&:hover': { color: 'error.dark' } }}
                  onClick={() => onDelete(program)}
                >
                  <DeleteIcon sx={{ height: 16, width: 16 }} />
                </Button>
              </Box>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
