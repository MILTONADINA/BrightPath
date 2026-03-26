import { useState } from "react";
import Box from "@mui/material/Box";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityIcon from "@mui/icons-material/Visibility";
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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { VirtualizedList } from "@/components/shared/VirtualizedList";
import { useStudents, useDeleteStudent } from "@/hooks/useStudents";
import { prodConsole } from "@/lib/production-logger";

interface StudentsTableProps {
  searchQuery: string;
  selectedStudents?: string[];
  onSelectionChange?: (selected: string[]) => void;
}

export function StudentsTable({
  searchQuery,
  selectedStudents = [],
  onSelectionChange,
}: StudentsTableProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();

  const [localSelected, setLocalSelected] = useState<string[]>(selectedStudents);

  const { data: studentsResult, isLoading, error } = useStudents();
  // @ts-expect-error - data property missing on type definition but present in runtime
  const rawStudents = studentsResult?.data;
  const students = Array.isArray(rawStudents) ? rawStudents : [];
  const { mutate: deleteStudent, isPending: isDeleting } = useDeleteStudent();

  // Filter locally for now as useStudents fetches all.
  // Ideally backend should support filtering/search params as done in useAnnouncements/useMessages.
  // For now implementing simple client-side search/filter to match previous behavior
  const filteredStudents = students.filter(student => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    const fullName = `${student.firstName} ${student.lastName}`.toLowerCase();
    return (
      fullName.includes(query) ||
      student.admissionNumber?.toLowerCase().includes(query)
    );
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
                Email
              </TableHead>
              <TableHead
                scope="col"
                sx={{ display: { xs: 'none', lg: 'table-cell' }, fontSize: { md: '0.875rem' } }}
              >
                Phone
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
                      #{student.admissionNumber}
                </TableCell>
                <TableCell sx={{ fontSize: { md: '0.875rem' } }}>
                    {student.firstName} {student.lastName}
                </TableCell>
                <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: { md: '0.875rem' } }}>
                  {/* @ts-expect-error - email missing on type */}
                  {student.email || '-'}
                </TableCell>
                <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, fontSize: { md: '0.875rem' } }}>
                  {/* @ts-expect-error - phone missing on type */}
                  {student.phone || '-'}
                </TableCell>
                <TableCell sx={{ fontSize: { md: '0.875rem' } }}>
                  {/* @ts-expect-error - enrollments missing on type */}
                  {student.student_enrollments?.[0]?.classes?.name || "N/A"}
                </TableCell>
                <TableCell>{getStatusBadge((student as unknown as { status: string }).status || 'active')}</TableCell>
                <TableCell sx={{ textAlign: 'right' }}>
                  <TooltipProvider>
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5 ,  gap: { md: 0.5 } }}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            sx={{ height: { lg: 32 }, width: { lg: 32 }, touchAction: 'manipulation', '&:hover': { transform: 'scale(1.05)' } }}
                            onClick={() => {
                              try {
                                navigate(`/students/${student.id}`);
                              } catch (error) {
                                prodConsole.error("Navigation error", error);
                              }
                            }}
                            aria-label={`View details`}
                          >
                            <VisibilityIcon
                              sx={{ height: { md: 16 }, width: { md: 16 } }}
                              aria-hidden="true"
                            />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <Box component="p" sx={{ fontSize: { sm: '0.875rem' } }}>
                            View Details (V)
                          </Box>
                        </TooltipContent>
                      </Tooltip>

                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            sx={{ height: { lg: 32 }, width: { lg: 32 }, touchAction: 'manipulation', '&:hover': { transform: 'scale(1.05)' } }}
                            onClick={() => {
                              try {
                                navigate(`/students/${student.id}/edit`);
                              } catch (error) {
                                prodConsole.error("Navigation error", error);
                              }
                            }}
                            aria-label={`Edit`}
                          >
                            <EditIcon
                              sx={{ height: { md: 16 }, width: { md: 16 } }}
                              aria-hidden="true"
                            />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <Box component="p" sx={{ fontSize: { sm: '0.875rem' } }}>
                            Edit Student (E)
                          </Box>
                        </TooltipContent>
                      </Tooltip>

                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            sx={{ height: { lg: 32 }, width: { lg: 32 }, touchAction: 'manipulation', '&:hover': { transform: 'scale(1.05)' } }}
                            onClick={() => deleteStudent(student.id)}
                            disabled={isDeleting}
                            aria-label={`Delete`}
                          >
                            <DeleteIcon
                              sx={{ height: { md: 16 }, width: { md: 16 } }}
                              aria-hidden="true"
                            />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <Box component="p" sx={{ fontSize: { sm: '0.875rem' } }}>Delete Student</Box>
                        </TooltipContent>
                      </Tooltip>
                    </Box>
                  </TooltipProvider>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </Box>
  );
}
