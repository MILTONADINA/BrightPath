import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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
import { Eye, Edit } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";

interface StudentsTableProps {
  searchQuery: string;
}

export function StudentsTable({ searchQuery }: StudentsTableProps) {
  const navigate = useNavigate();

  const { data: students, isLoading } = useQuery({
    queryKey: ["students", searchQuery],
    queryFn: async () => {
      let query = supabase
        .from("students")
        .select(`
          id,
          admission_number,
          status,
          admission_date,
          profile_id,
          profiles!inner(
            full_name,
            email,
            phone,
            date_of_birth
          )
        `)
        .order("admission_number", { ascending: true });

      if (searchQuery) {
        query = query.or(
          `admission_number.ilike.%${searchQuery}%,profiles.full_name.ilike.%${searchQuery}%`
        );
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }

  if (!students || students.length === 0) {
    return (
      <div className="text-center py-12 border rounded-lg">
        <p className="text-muted-foreground">No students found</p>
      </div>
    );
  }

  return (
    <div className="border rounded-lg">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Admission No.</TableHead>
            <TableHead>Full Name</TableHead>
            <TableHead>Date of Birth</TableHead>
            <TableHead>Contact</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {students.map((student: any) => (
            <TableRow key={student.id}>
              <TableCell className="font-medium">
                {student.admission_number}
              </TableCell>
              <TableCell>{student.profiles.full_name}</TableCell>
              <TableCell>
                {new Date(student.profiles.date_of_birth).toLocaleDateString()}
              </TableCell>
              <TableCell>
                <div className="text-sm">
                  {student.profiles.email && (
                    <div>{student.profiles.email}</div>
                  )}
                  {student.profiles.phone && (
                    <div className="text-muted-foreground">
                      {student.profiles.phone}
                    </div>
                  )}
                </div>
              </TableCell>
              <TableCell>
                <Badge
                  variant={
                    student.status === "active" ? "default" : "secondary"
                  }
                >
                  {student.status}
                </Badge>
              </TableCell>
              <TableCell className="text-right">
                <div className="flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => navigate(`/students/${student.id}`)}
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => navigate(`/students/${student.id}/edit`)}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
