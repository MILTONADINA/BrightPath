import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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
import { Eye, Edit, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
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
import { useAuth } from "@/contexts/AuthContext";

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
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
  const { profile } = useAuth();
  const [localSelected, setLocalSelected] =
    useState<string[]>(selectedStudents);

  const {
    data: students,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["students", profile?.school_id, searchQuery],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      let query = supabase
        .from("students")
        .select(
          `
          *,
          profile:profiles!inner(
            id,
            full_name,
            email,
            phone,
            date_of_birth,
            gender,
            school_id
          ),
          enrollments(
            id,
            class_section:class_sections(
              id,
              name,
              program:programs(
                name
              )
            )
          )
        `
        )
        .eq("profile.school_id", profile.school_id)
        .order("created_at", { ascending: false });

      if (searchQuery && searchQuery.trim()) {
        // Sanitize search query to prevent SQL injection
        const { sanitizeSearchQuery } = await import(
          "@/lib/input-sanitization"
        );
        const sanitizedQuery = sanitizeSearchQuery(searchQuery.trim());
        query = query.or(
          `admission_number.ilike.%${sanitizedQuery}%,profile.full_name.ilike.%${sanitizedQuery}%`
        );
      }

      const { data, error } = await query;

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.school_id,
    staleTime: 2 * 60 * 1000, // Cache for 2 minutes
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const deleteMutation = useMutation({
    mutationFn: async (studentId: string) => {
      const { error } = await supabase
        .from("students")
        .delete()
        .eq("id", studentId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      toast({
        title: "Success",
        description: "Student deleted successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: `Failed to delete student: ${error.message}`,
        variant: "destructive",
      });
    },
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
    const newSelected = checked ? students?.map((s) => s.id) || [] : [];
    setLocalSelected(newSelected);
    onSelectionChange?.(newSelected);
  };

  if (error) {
    return (
      <div className="p-4 text-center">
        <p className="text-destructive">
          Failed to load students: {error.message}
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

  const studentsList = students || [];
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
                onDelete={(id) => deleteMutation.mutate(id)}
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
            onDelete={(id) => deleteMutation.mutate(id)}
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
                className="hover:bg-muted/50 min-h-[72px] sm:min-h-[64px] md:min-h-[auto]"
              >
                {onSelectionChange && (
                  <TableCell>
                    <Checkbox
                      checked={localSelected.includes(student.id)}
                      onCheckedChange={(checked) =>
                        handleSelect(student.id, checked as boolean)
                      }
                      aria-label={`Select ${student.profile?.full_name}`}
                      className="h-6 w-6 sm:h-5 sm:w-5"
                    />
                  </TableCell>
                )}
                <TableCell className="font-medium text-lg sm:text-base md:text-sm">
                  {student.admission_number}
                </TableCell>
                <TableCell className="text-lg sm:text-base md:text-sm">
                  {student.profile?.full_name}
                </TableCell>
                <TableCell className="max-w-[200px] truncate text-lg sm:text-base md:text-sm">
                  {student.profile?.email}
                </TableCell>
                <TableCell className="hidden lg:table-cell text-lg sm:text-base md:text-sm">
                  {student.profile?.phone}
                </TableCell>
                <TableCell className="text-lg sm:text-base md:text-sm">
                  {student.enrollments?.[0]?.class_section?.name || "N/A"}
                </TableCell>
                <TableCell>{getStatusBadge(student.status)}</TableCell>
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
                                import("@/lib/production-logger")
                                  .then(({ prodConsole }) => {
                                    prodConsole.error(
                                      "[StudentsTable] Navigation error:",
                                      error
                                    );
                                  })
                                  .catch(() =>
                                    console.error(
                                      "[StudentsTable] Logger import failed, error:",
                                      error
                                    )
                                  );
                              }
                            }}
                            aria-label={`View details for ${
                              student.profile?.full_name ||
                              student.admission_number
                            }`}
                          >
                            <Eye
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
                                import("@/lib/production-logger")
                                  .then(({ prodConsole }) => {
                                    prodConsole.error(
                                      "[StudentsTable] Navigation error:",
                                      error
                                    );
                                  })
                                  .catch(() =>
                                    console.error(
                                      "[StudentsTable] Logger import failed, error:",
                                      error
                                    )
                                  );
                              }
                            }}
                            aria-label={`Edit ${
                              student.profile?.full_name ||
                              student.admission_number
                            }`}
                          >
                            <Edit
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
                            onClick={() => deleteMutation.mutate(student.id)}
                            disabled={deleteMutation.isPending}
                            aria-label={`Delete ${
                              student.profile?.full_name ||
                              student.admission_number
                            }`}
                          >
                            <Trash2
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
