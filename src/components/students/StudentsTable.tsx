import { useState } from "react";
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
      <div className="p-4 text-center">
        <p className="text-destructive">
          Failed to load students: {(error as Error).message}
        </p>
        <Button
          variant="outline"
          onClick={() =>
            queryClient.invalidateQueries({ queryKey: ["students"] })
          }
          className="mt-2"
        >
          Retry
        </Button>
      </div>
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
            <div className="p-2">
              <StudentCard
                key={student.id}
                student={student}
                isSelected={localSelected.includes(student.id)}
                onSelect={handleSelect}
                onDelete={(id) => deleteStudent(id)}
              />
            </div>
          )}
          className="h-[600px]"
        />
      );
    }
    return (
      <div className="space-y-3">
        {studentsList.map((student) => (
          <StudentCard
            key={student.id}
            student={student}
            isSelected={localSelected.includes(student.id)}
            onSelect={handleSelect}
            onDelete={(id) => deleteStudent(id)}
          />
        ))}
      </div>
    );
  }

  // Desktop table view - use pagination for large lists instead of virtualization
  // Virtualization in tables is complex, so we'll rely on server-side pagination
  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <Table role="table" aria-label="Students list">
          <TableHeader>
            <TableRow>
              {onSelectionChange && (
                <TableHead
                  scope="col"
                  className="w-[70px] sm:w-[60px] md:w-[50px]"
                >
                  <Checkbox
                    checked={
                      localSelected.length === studentsList.length &&
                      studentsList.length > 0
                    }
                    onCheckedChange={handleSelectAll}
                    aria-label="Select all"
                    className="h-6 w-6 sm:h-5 sm:w-5"
                  />
                </TableHead>
              )}
              <TableHead
                scope="col"
                className="text-lg sm:text-base md:text-sm"
              >
                Admission No.
              </TableHead>
              <TableHead
                scope="col"
                className="text-lg sm:text-base md:text-sm"
              >
                Name
              </TableHead>
              <TableHead
                scope="col"
                className="text-lg sm:text-base md:text-sm"
              >
                Email
              </TableHead>
              <TableHead
                scope="col"
                className="hidden lg:table-cell text-lg sm:text-base md:text-sm"
              >
                Phone
              </TableHead>
              <TableHead
                scope="col"
                className="text-lg sm:text-base md:text-sm"
              >
                Class
              </TableHead>
              <TableHead
                scope="col"
                className="text-lg sm:text-base md:text-sm"
              >
                Status
              </TableHead>
              <TableHead
                scope="col"
                className="text-right text-lg sm:text-base md:text-sm"
              >
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {studentsList.map((student) => (
              <TableRow
                key={student.id}
                className="hover:bg-muted/50 min-h-[72px] sm:min-h-[64px] md:min-h-auto"
              >
                {onSelectionChange && (
                  <TableCell>
                    <Checkbox
                      checked={localSelected.includes(student.id)}
                      onCheckedChange={(checked) =>
                        handleSelect(student.id, checked as boolean)
                      }
                      aria-label={`Select ${student.first_name} ${student.last_name}`}
                      className="h-6 w-6 sm:h-5 sm:w-5"
                    />
                  </TableCell>
                )}
                <TableCell className="font-medium text-lg sm:text-base md:text-sm">
                      #{student.admissionNumber}
                </TableCell>
                <TableCell className="text-lg sm:text-base md:text-sm">
                    {student.firstName} {student.lastName}
                </TableCell>
                <TableCell className="max-w-[200px] truncate text-lg sm:text-base md:text-sm">
                  {/* @ts-expect-error - email missing on type */}
                  {student.email || '-'}
                </TableCell>
                <TableCell className="hidden lg:table-cell text-lg sm:text-base md:text-sm">
                  {/* @ts-expect-error - phone missing on type */}
                  {student.phone || '-'}
                </TableCell>
                <TableCell className="text-lg sm:text-base md:text-sm">
                  {/* @ts-expect-error - enrollments missing on type */}
                  {student.student_enrollments?.[0]?.classes?.name || "N/A"}
                </TableCell>
                <TableCell>{getStatusBadge((student as unknown as { status: string }).status || 'active')}</TableCell>
                <TableCell className="text-right">
                  <TooltipProvider>
                    <div className="flex justify-end gap-2 sm:gap-1.5 md:gap-1">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-12 w-12 sm:h-10 sm:w-10 md:h-9 md:w-9 lg:h-8 lg:w-8 hover-scale-sm touch-manipulation"
                            onClick={() => {
                              try {
                                navigate(`/students/${student.id}`);
                              } catch (error) {
                                console.error("Navigation error", error);
                              }
                            }}
                            aria-label={`View details`}
                          >
                            <VisibilityIcon
                              className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4"
                              aria-hidden="true"
                            />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-base sm:text-sm">
                            View Details (V)
                          </p>
                        </TooltipContent>
                      </Tooltip>

                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-12 w-12 sm:h-10 sm:w-10 md:h-9 md:w-9 lg:h-8 lg:w-8 hover-scale-sm touch-manipulation"
                            onClick={() => {
                              try {
                                navigate(`/students/${student.id}/edit`);
                              } catch (error) {
                                console.error("Navigation error", error);
                              }
                            }}
                            aria-label={`Edit`}
                          >
                            <EditIcon
                              className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4"
                              aria-hidden="true"
                            />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-base sm:text-sm">
                            Edit Student (E)
                          </p>
                        </TooltipContent>
                      </Tooltip>

                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-12 w-12 sm:h-10 sm:w-10 md:h-9 md:w-9 lg:h-8 lg:w-8 hover-scale-sm touch-manipulation"
                            onClick={() => deleteStudent(student.id)}
                            disabled={isDeleting}
                            aria-label={`Delete`}
                          >
                            <DeleteIcon
                              className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4"
                              aria-hidden="true"
                            />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-base sm:text-sm">Delete Student</p>
                        </TooltipContent>
                      </Tooltip>
                    </div>
                  </TooltipProvider>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
