import PeopleIcon from "@mui/icons-material/People";
import { format } from "date-fns";
import Box from "@mui/material/Box";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Student } from "@/hooks/useUniversity";
import { TableCell } from "@mui/material";

/**
 * Extracted out of Dashboard.tsx so the search wiring fits under the 300-line
 * portal cap.
 *
 * Why the search wiring exists at all: the "Student Search" Input on the
 * registrar dashboard captured `searchTerm` into state and then used it for
 * nothing — the list below rendered the raw query result unfiltered. Every other
 * not-yet-wired control on that page (Advanced Search, the per-row View button)
 * is `disabled` AND labelled "coming soon", so an operable box that silently
 * ignores what you type was an omission, not a deliberate stub.
 */
function filterStudentsBySearch(
  students: Student[] | undefined,
  searchTerm: string,
): Student[] {
  const q = searchTerm.trim().toLowerCase();
  const rows = students ?? [];
  if (!q) return rows;
  return rows.filter((student) =>
    `${student.first_name ?? ""} ${student.last_name ?? ""} ${student.admission_number ?? ""}`
      .toLowerCase()
      .includes(q),
  );
}

interface RecentStudentsCardProps {
  students: Student[] | undefined;
  searchTerm: string;
}

export function RecentStudentsCard({ students, searchTerm }: RecentStudentsCardProps) {
  const query = searchTerm.trim();
  const visibleStudents = filterStudentsBySearch(students, searchTerm);

  return (
    <Card>
      <CardHeader>
        {/* The heading has to say when the list is filtered, otherwise a search
            miss is indistinguishable from "this student is not enrolled". */}
        <CardTitle>{query ? `Students matching "${query}"` : "Recent Students"}</CardTitle>
        <CardDescription>
          {query ? `${visibleStudents.length} of ${(students ?? []).length} recent records` : "Latest student records"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {visibleStudents.length > 0 ? (
          <Box sx={{ overflowX: 'auto' }}>
            <Box component="table" sx={{ width: '100%' }}>
              <thead>
                <Box component="tr" sx={{ borderBottom: 1, borderColor: 'divider' }}>
                  <TableCell component="th" sx={{ textAlign: 'left', py: 1, px: 2 }}>Name</TableCell>
                  <TableCell component="th" sx={{ textAlign: 'left', py: 1, px: 2 }}>Admission No.</TableCell>
                  <TableCell component="th" sx={{ textAlign: 'left', py: 1, px: 2 }}>Status</TableCell>
                  <TableCell component="th" sx={{ textAlign: 'left', py: 1, px: 2 }}>Registered</TableCell>
                  <TableCell component="th" sx={{ textAlign: 'left', py: 1, px: 2 }}>Actions</TableCell>
                </Box>
              </thead>
              <tbody>
                {visibleStudents.map((student: Student) => (
                  <Box component="tr" key={student.id} sx={{ borderBottom: 1, borderColor: 'divider', '&:hover': { bgcolor: 'action.hover' } }}>
                    <TableCell sx={{ py: 1, px: 2, fontWeight: 500 }}>
                      {student.first_name} {student.last_name}
                    </TableCell>
                    <TableCell sx={{ py: 1, px: 2 }}>{student.admission_number}</TableCell>
                    <TableCell sx={{ py: 1, px: 2 }}>
                      <Badge
                        variant={
                          student.status === "active"
                            ? "default"
                            : student.status === "pending"
                            ? "secondary"
                            : "outline"
                        }
                      >
                        {student.status}
                      </Badge>
                    </TableCell>
                    <TableCell sx={{ py: 1, px: 2 }}>
                      {format(new Date(student.created_at), "PP")}
                    </TableCell>
                    <TableCell sx={{ py: 1, px: 2 }}>
                      <Button variant="ghost" size="sm" disabled title="Student details coming soon" aria-label="View student (coming soon)">View</Button>
                    </TableCell>
                  </Box>
                ))}
              </tbody>
            </Box>
          </Box>
        ) : (
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            <PeopleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
            {/* A filtered miss and an empty roster are different facts; the copy
                must not let the first be read as the second. */}
            <p>{query ? `No student matches "${query}"` : "No students found"}</p>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
