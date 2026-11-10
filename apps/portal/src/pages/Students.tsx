import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
import { useState, useEffect } from "react";
import AddIcon from "@mui/icons-material/Add";
import DownloadIcon from "@mui/icons-material/Download";
import FilterListIcon from "@mui/icons-material/FilterList";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import SearchIcon from "@mui/icons-material/Search";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { useStudentStats, useUpdateStudentStatus } from "@/hooks/useStudents";
import { AddStudentDialog } from "@/components/students/StudentDialog";
import { EnrollStudentDialog } from "@/components/students/EnrollStudentDialog";
import { useExport } from "@/hooks/useExport";
import { toast } from "sonner";
import { FeatureGate } from "@/components/ui/FeatureGate";
import { StudentsTableSkeleton } from "@/components/students/StudentsTableSkeleton";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useStudentsSearch } from './useStudentsSearch';
import Box from "@mui/material/Box";
import { ErrorState } from '@/components/shared/ErrorState';

const Students = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [enrollDialogState, setEnrollDialogState] = useState<{
    open: boolean;
    studentId: string;
    studentName: string;
  }>({ open: false, studentId: "", studentName: "" });

  useEffect(() => {
    const action = searchParams.get("action");
    if (action === "new") {
      setIsAddDialogOpen(true);
      setSearchParams({});
    }
  }, [searchParams, setSearchParams]);

  const { students, isLoading, error } = useStudentsSearch(searchQuery);
  const visibleStudents = statusFilter === "all" ? (students ?? []) : (students ?? []).filter((s) => s.current_status === statusFilter);
  const { data: stats, error: statsError, refetch: refetchStats } = useStudentStats();
  const updateStatusMutation = useUpdateStudentStatus();
  const { exportStudents, exportToCSV } = useExport();

  const handleStatusChange = (studentId: string, newStatus: "active" | "suspended" | "graduated" | "withdrawn") => {
    updateStatusMutation.mutate({ studentId, status: newStatus }); // failure is toasted by the mutation's onError
  };
  const handleExportStudents = async () => {
    try {
      await exportStudents('csv'); // backend export
    } catch { // Fallback to client-side export if backend fails
      const exportData = (students || []).map(s => {
        const g = s.student_guardians?.[0]?.guardians;
        return {
          id: s.id, admission_number: s.admission_number, enrollment_date: s.enrollment_date,
          status: s.current_status, full_name: `${s.first_name} ${s.last_name}`,
          date_of_birth: s.date_of_birth, gender: s.gender,
          guardian_name: g ? `${g.first_name} ${g.last_name}` : '',
          guardian_phone: g?.phone_primary || '', guardian_email: g?.email || '',
          created_at: s.created_at, updated_at: s.updated_at,
        };
      });
      await exportToCSV(exportData, "students");
    }
  };

  const statsData = [
    { label: "Total Students", value: stats?.total || 0, muiColor: "primary.main" },
    { label: "Active", value: stats?.active || 0, muiColor: "success.main" },
    { label: "Suspended", value: stats?.suspended || 0, muiColor: "error.main" },
    { label: "New This Month", value: stats?.newThisMonth || 0, muiColor: "secondary.main" },
  ];

  // INV-TRUTH-001: failed student statistics are unavailable, not four zero KPIs.
  if (statsError) return <ErrorState error={statsError} retry={() => { void refetchStats(); }} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 4, sm: 3 } }}>
        {/* Header */}
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' }, gap: { xs: 3, sm: 2 } }}>
          <div>
            <Box component="h1" sx={{ fontSize: { md: '2.25rem' }, fontWeight: 700 }}>Student Management</Box>
            <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mt: { sm: 0.5 } }}>
              Manage student records, enrollments, and information
            </Box>
          </div>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: 2, sm: 1 } }}>
            <FeatureGate featureKey="bulk_operations">
              {CLIENT_ROW_EXPORT_ADMITTED && (
                <Button
                  variant="outline"
                  size="default"
                  disabled={!students?.length}
                  sx={{ minHeight: { sm: '44px' } }}
                  onClick={() => { handleExportStudents().catch(() => toast.error("Could not export students. Please try again.")); }}
                >
                  <DownloadIcon sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 } }} />
                  <Box component="span" sx={{ fontSize: { sm: '1rem' } }}>Export</Box>
                </Button>
              )}
            </FeatureGate>
            <Button variant="accent" size="default" onClick={() => setIsAddDialogOpen(true)} sx={{ minHeight: { sm: '44px' } }}>
              <AddIcon sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 } }} />
              <Box component="span" sx={{ fontSize: { sm: '1rem' } }}>Add Student</Box>
            </Button>
          </Box>
        </Box>

        {/* Stats */}
        <Box sx={{ display: 'grid', gap: { xs: 2.5, sm: 2 }, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, 1fr)' } }}>
          {statsData.map((stat, index) => (
            <Card key={index}>
              <CardHeader sx={{ pb: { sm: 1.5 } }}>
                <CardDescription sx={{ fontSize: { sm: '0.875rem' } }}>{stat.label}</CardDescription>
              </CardHeader>
              <CardContent>
                <Box component="p" sx={{ fontSize: { sm: '1.875rem', xs: '3rem' }, fontWeight: 700, color: stat.muiColor }}>{stat.value}</Box>
              </CardContent>
            </Card>
          ))}
        </Box>

        {/* Search and Filters */}
        <Card>
          <CardHeader>
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' }, gap: { xs: 2.5, sm: 2 } }}>
              <Box sx={{ position: 'relative', flex: 1 }}>
                <SearchIcon sx={{ position: 'absolute', left: { sm: 12 }, top: '50%', transform: 'translateY(-50%)', height: { sm: 16 }, width: { sm: 16 }, color: 'text.secondary' }} />
                <Input
                  placeholder="Search students by name, ID, or guardian..."
                  sx={{ pl: { sm: 5 }, fontSize: { sm: '0.875rem' }, minHeight: { sm: '44px' } }}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </Box>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" sx={{ width: { sm: 'auto' }, minHeight: { sm: '44px' }, fontSize: { sm: '1rem' } }}>
                    <FilterListIcon sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 } }} />
                    {statusFilter === "all" ? "Filters" : `Status: ${statusFilter}`}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Filter by status</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {["all", "active", "suspended", "graduated", "withdrawn"].map((s) => (
                    <DropdownMenuItem key={s} onClick={() => setStatusFilter(s)}>
                      {(statusFilter === s ? "✓ " : "") + s.charAt(0).toUpperCase() + s.slice(1)}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </Box>
          </CardHeader>

          <CardContent>
            {isLoading ? (
              <StudentsTableSkeleton count={10} />
            ) : error ? (
              <Box sx={{ textAlign: 'center', py: { xs: 8, sm: 4 } }}>
                <Box component="p" sx={{ color: 'error.main', fontSize: { sm: '1rem' } }}>Error loading students: {error.message}</Box>
              </Box>
            ) : visibleStudents.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: { xs: 8, sm: 4 } }}>
                <Box component="p" sx={{ color: 'text.secondary', fontSize: { sm: '1rem' } }}>No students found.</Box>
                <Button variant="link" onClick={() => setIsAddDialogOpen(true)} sx={{ fontSize: { sm: '1rem' }, minHeight: { sm: 'unset', xs: '48px' } }}>
                  Add your first student
                </Button>
              </Box>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead>Guardian</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                {visibleStudents.map((student) => {
                    // Get primary guardian info
                    const primaryGuardian = student.student_guardians?.[0]?.guardians;
                    const guardianName = primaryGuardian
                      ? `${primaryGuardian.first_name} ${primaryGuardian.last_name}`
                      : 'N/A';
                    const guardianPhone = primaryGuardian?.phone_primary || 'N/A';
                    // Get current enrollment
                    const currentEnrollment = student.student_enrollments?.[0];
                    const className = currentEnrollment?.class_sections?.classes?.name || 'Not Enrolled';
                    const fullName = `${student.first_name} ${student.last_name}`;

                    return (
                    <TableRow key={student.id} sx={{ '&:hover': { bgcolor: 'action.hover' } }}>
                      <TableCell sx={{ fontWeight: 500 }}>{student.admission_number}</TableCell>
                      <TableCell>{fullName}</TableCell>
                      <TableCell>{className}</TableCell>
                      <TableCell>{guardianName}</TableCell>
                      <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {guardianPhone}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            student.current_status === "active"
                              ? "default"
                              : student.current_status === "suspended"
                              ? "destructive"
                              : "secondary"
                          }
                        >
                          {student.current_status.charAt(0).toUpperCase() + student.current_status.slice(1)}
                        </Badge>
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" aria-label="Student actions menu">
                              <MoreVertIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => void navigate(`/students/${student.id}/details`)}>View Details</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => void navigate(`/students/${student.id}/details`)}>Edit Info</DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() =>
                                setEnrollDialogState({
                                  open: true,
                                  studentId: student.id,
                                  studentName: fullName,
                                })
                              }
                            >
                              Enroll in Class
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => void navigate(`/students/${student.id}/details?tab=academics`)}>View Grades</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => void navigate(`/students/${student.id}/details?tab=finance`)}>Fee History</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {student.current_status === "active" ? (
                              <DropdownMenuItem
                                sx={{ color: 'error.main' }}
                                onClick={() => handleStatusChange(student.id, "suspended")}
                              >
                                Suspend
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem
                                onClick={() => handleStatusChange(student.id, "active")}
                              >
                                Activate
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  )})}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Add Student Dialog */}
        <AddStudentDialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen} />

        {/* Enroll Student Dialog */}
        <EnrollStudentDialog
          open={enrollDialogState.open}
          onOpenChange={(open) => setEnrollDialogState({ ...enrollDialogState, open })}
          studentId={enrollDialogState.studentId}
          studentName={enrollDialogState.studentName}
        />
    </Box>
  );
};
export default Students;
