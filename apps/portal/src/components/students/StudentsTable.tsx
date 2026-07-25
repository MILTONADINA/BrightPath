import { useState } from "react";
import Box from "@mui/material/Box";
import { useQueryClient } from "@tanstack/react-query";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { StudentCard } from "./StudentCard";
import { StudentsTableSkeleton } from "./StudentsTableSkeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { VirtualizedList } from "@/components/shared/VirtualizedList";
import { useStudents, useDeleteStudent } from "@/hooks/useStudents";
import { StudentActionButtons } from "./StudentActionButtons";
import { filterStudentRows } from "./filterStudentRows";
import { normalizeStudentRows, type RawStudentRow } from "./normalizeStudentRows";
import type { Student } from "@/types/models";

/**
 * Shape of a single row as actually returned by the students list endpoint
 * (GET /students, unwrapped from the { success, data, meta } envelope by the
 * backendApi response interceptor).
 *
 * The base camelCase `Student` model (firstName/lastName/admissionNumber/…) is
 * extended with the snake_case + relational fields the backend eager-loads and
 * the table/card actually render: the raw snake_case name fields used for the
 * row aria-label, the enrollment status (`current_status` on the wire) and the
 * nested enrollment → class_sections → classes relation.
 *
 * The list projection deliberately omits the student's own email/phone (PII
 * clamp), so the contact column renders the primary guardian instead — see
 * normalizeStudentRows, which flattens the class/status/guardian fields before
 * anything reads them.
 */
type StudentRow = Student &
  RawStudentRow & {
    first_name?: string;
    last_name?: string;
    admission_number?: string;
  };

interface StudentsTableProps {
  searchQuery: string;
  selectedStudents?: string[];
  onSelectionChange?: (selected: string[]) => void;
  /** Selected class id, or "all" for no class filter. */
  classFilter?: string;
  /** Selected enrollment status, or "all" for no status filter. */
  statusFilter?: string;
}

export function StudentsTable({
  searchQuery,
  selectedStudents = [],
  onSelectionChange,
  classFilter = "all",
  statusFilter = "all",
}: StudentsTableProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();

  const [localSelected, setLocalSelected] = useState<string[]>(selectedStudents);

  const { data: studentsResult, isLoading, error } = useStudents();
  // Normalise BEFORE filtering/rendering: the wire shape nests the class two
  // levels deep and names the status `current_status` (see normalizeStudentRows).
  const students = normalizeStudentRows<StudentRow>(
    Array.isArray(studentsResult) ? (studentsResult as StudentRow[]) : [],
  );
  const { mutate: deleteStudent, isPending: isDeleting } = useDeleteStudent();

  // Filter locally: useStudents() fetches the full list (no server-side
  // search/filter params yet), so search + the page-level Class/Status Selects
  // narrow the loaded array via the shared filterStudentRows predicate.
  const filteredStudents = filterStudentRows(students, {
    searchQuery,
    classFilter,
    statusFilter,
  });

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive"> = {
      active: "default",
      inactive: "secondary",
      graduated: "secondary",
      suspended: "destructive",
    };

    return (
      <Badge variant={variants[status] || "default"}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };

  const handleSelect = (id: string, checked: boolean) => {
    const newSelected = checked
      ? [...localSelected, id]
      : localSelected.filter((s) => s !== id);

    setLocalSelected(newSelected);
    onSelectionChange?.(newSelected);
  };

  const handleSelectAll = (checked: boolean) => {
    const newSelected = checked ? filteredStudents.map((s) => s.id) || [] : [];
    setLocalSelected(newSelected);
    onSelectionChange?.(newSelected);
  };

  if (error) {
    return (
      <Box sx={{ p: 2, textAlign: 'center' }}>
        <Box component="p" sx={{ color: 'error.main' }}>
          Failed to load students: {(error as Error).message}
        </Box>
        <Button
          variant="outline"
          onClick={() =>
            queryClient.invalidateQueries({ queryKey: ["students"] })
          }
          sx={{ mt: 1 }}
        >
          Retry
        </Button>
      </Box>
    );
  }

  if (isLoading) {
    return <StudentsTableSkeleton isMobile={isMobile} />;
  }

  const studentsList = filteredStudents || [];
  const shouldVirtualize = studentsList.length > 100;

  // Mobile card view
  if (isMobile) {
    if (shouldVirtualize) {
      return (
        <VirtualizedList
          items={studentsList}
          itemHeight={120}
          renderItem={(student) => (
            <Box sx={{ p: 1 }}>
              <StudentCard
                key={student.id}
                student={student}
                isSelected={localSelected.includes(student.id)}
                onSelect={handleSelect}
                onDelete={(id) => deleteStudent(id)}
              />
            </Box>
          )}
          sx={{ height: '600px' }}
        />
      );
    }
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {studentsList.map((student) => (
          <StudentCard
            key={student.id}
            student={student}
            isSelected={localSelected.includes(student.id)}
            onSelect={handleSelect}
            onDelete={(id) => deleteStudent(id)}
          />
        ))}
      </Box>
    );
  }

  // Desktop table view - use pagination for large lists instead of virtualization
  // Virtualization in tables is complex, so we'll rely on server-side pagination
  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
      <Box sx={{ overflowX: 'auto' }}>
        <Table role="table" aria-label="Students list">
          <TableHeader>
            <TableRow>
              {onSelectionChange && (
                <TableHead
                  scope="col"
                  sx={{ width: { md: '50px' } }}
                >
                  <Checkbox
                    checked={
                      localSelected.length === studentsList.length &&
                      studentsList.length > 0
                    }
                    onCheckedChange={handleSelectAll}
                    aria-label="Select all"
                    sx={{ height: { sm: 20 }, width: { sm: 20 } }}
                  />
                </TableHead>
              )}
              <TableHead
                scope="col"
                sx={{ fontSize: { md: '0.875rem' } }}
              >
                Admission No.
              </TableHead>
              <TableHead
                scope="col"
                sx={{ fontSize: { md: '0.875rem' } }}
              >
                Name
              </TableHead>
              <TableHead
                scope="col"
                sx={{ fontSize: { md: '0.875rem' } }}
              >
                Guardian
              </TableHead>
              <TableHead
                scope="col"
                sx={{ display: { xs: 'none', lg: 'table-cell' }, fontSize: { md: '0.875rem' } }}
              >
                Guardian Phone
              </TableHead>
              <TableHead
                scope="col"
                sx={{ fontSize: { md: '0.875rem' } }}
              >
                Class
              </TableHead>
              <TableHead
                scope="col"
                sx={{ fontSize: { md: '0.875rem' } }}
              >
                Status
              </TableHead>
              <TableHead
                scope="col"
                sx={{ textAlign: 'right', fontSize: { md: '0.875rem' } }}
              >
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {studentsList.map((student) => (
              <TableRow
                key={student.id}
                sx={{ minHeight: { sm: '64px' }, '&:hover': { bgcolor: 'action.hover' } }}
              >
                {onSelectionChange && (
                  <TableCell>
                    <Checkbox
                      checked={localSelected.includes(student.id)}
                      onCheckedChange={(checked) =>
                        handleSelect(student.id, checked as boolean)
                      }
                      aria-label={`Select ${student.first_name} ${student.last_name}`}
                      sx={{ height: { sm: 20 }, width: { sm: 20 } }}
                    />
                  </TableCell>
                )}
                <TableCell sx={{ fontWeight: 500, fontSize: { md: '0.875rem' } }}>
                      #{student.admission_number}
                </TableCell>
                <TableCell sx={{ fontSize: { md: '0.875rem' } }}>
                    {student.first_name} {student.last_name}
                </TableCell>
                <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: { md: '0.875rem' } }}>
                  {student.guardianName || '-'}
                </TableCell>
                <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, fontSize: { md: '0.875rem' } }}>
                  {student.guardianPhone || '-'}
                </TableCell>
                <TableCell sx={{ fontSize: { md: '0.875rem' } }}>
                  {student.student_enrollments[0]?.classes?.name || "N/A"}
                </TableCell>
                <TableCell>{getStatusBadge(student.status)}</TableCell>
                <TableCell sx={{ textAlign: 'right' }}>
                  <StudentActionButtons
                    studentId={student.id}
                    onView={(id) => navigate(`/students/${id}/details`)}
                    onEdit={(id) => navigate(`/students/${id}/details`)}
                    onDelete={(id) => deleteStudent(id)}
                    isDeleting={isDeleting}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </Box>
  );
}
