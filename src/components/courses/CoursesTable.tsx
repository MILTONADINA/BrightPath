import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Eye, Edit, Trash2 } from "lucide-react";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";

interface CoursesTableProps {
  searchQuery: string;
}

export function CoursesTable({ searchQuery }: CoursesTableProps) {
  const { data: courses, isLoading } = useQuery({
    queryKey: ["courses", searchQuery],
    queryFn: async () => {
      let query = supabase
        .from("courses")
        .select(`
          *,
          program:programs(name),
          department:departments(name)
        `)
        .order("name");

      if (searchQuery && searchQuery.trim()) {
        // Sanitize search query to prevent SQL injection
        const { sanitizeSearchQuery } = await import("@/lib/input-sanitization");
        const sanitizedQuery = sanitizeSearchQuery(searchQuery.trim());
        query = query.or(`name.ilike.%${sanitizedQuery}%,code.ilike.%${sanitizedQuery}%`);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  if (isLoading) {
    return <LoadingSpinner />;
  }

  if (!courses || courses.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">No courses found</p>
      </div>
    );
  }

  return (
    <div className="rounded-md border overflow-hidden">
      <div className="overflow-x-auto">
        <Table role="table" aria-label="Courses list">
        <TableHeader>
          <TableRow>
            <TableHead>Course Code</TableHead>
            <TableHead>Course Name</TableHead>
            <TableHead>Program</TableHead>
            <TableHead>Department</TableHead>
            <TableHead>Credits</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {courses.map((course) => (
            <TableRow key={course.id}>
              <TableCell className="font-medium">{course.code}</TableCell>
              <TableCell>{course.name}</TableCell>
              <TableCell>
                <Badge variant="outline">{course.program?.name}</Badge>
              </TableCell>
              <TableCell>
                <Badge variant="secondary">{course.department?.name}</Badge>
              </TableCell>
              <TableCell>{course.credits || "-"}</TableCell>
              <TableCell className="text-right">
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" size="sm" aria-label={`View ${course.name}`}>
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" size="sm" aria-label={`Edit ${course.name}`}>
                    <Edit className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" size="sm" aria-label={`Delete ${course.name}`}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      </div>
    </div>
  );
}
