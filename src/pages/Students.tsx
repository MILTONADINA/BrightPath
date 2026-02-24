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
import { useStudents, useStudentStats, useUpdateStudentStatus } from "@/hooks/useStudents";
import { AddStudentDialog } from "@/components/students/StudentDialog";
import { EnrollStudentDialog } from "@/components/students/EnrollStudentDialog";
import { useExport } from "@/hooks/useExport";
import { FeatureGate } from "@/components/ui/FeatureGate";
import { StudentsTableSkeleton } from "@/components/students/StudentsTableSkeleton";
import { useNavigate, useSearchParams } from "react-router-dom";

const Students = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [enrollDialogState, setEnrollDialogState] = useState<{
    open: boolean;
    studentId: string;
    studentName: string;
  }>({ open: false, studentId: "", studentName: "" });

  // Handle query params from Admin Dashboard quick actions
  useEffect(() => {
    const action = searchParams.get("action");
    if (action === "new") {
      setIsAddDialogOpen(true);
      // Clear the action param after handling
      setSearchParams({});
    }
  }, [searchParams, setSearchParams]);

  // Fetch real data from database
  const { data: studentsResponse, isLoading, error } = useStudents({ searchQuery });
  const students = studentsResponse?.data || [];
  const { data: stats } = useStudentStats();
  const updateStatusMutation = useUpdateStudentStatus();
  const { exportStudents, exportToCSV } = useExport();

  const handleStatusChange = async (studentId: string, newStatus: "active" | "suspended" | "graduated" | "withdrawn") => {
    await updateStatusMutation.mutateAsync({ studentId, status: newStatus });
  };

  const statsData = [
    { label: "Total Students", value: stats?.total || 0, color: "text-primary" },
    { label: "Active", value: stats?.active || 0, color: "text-success" },
    { label: "Suspended", value: stats?.suspended || 0, color: "text-destructive" },
    { label: "New This Month", value: stats?.newThisMonth || 0, color: "text-accent" },
  ];

  return (
    <div className="space-y-8 sm:space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-6 sm:gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-5xl sm:text-3xl md:text-4xl font-bold">Student Management</h1>
            <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-1">
              Manage student records, enrollments, and information
            </p>
          </div>
          <div className="flex flex-wrap gap-4 sm:gap-2">
            <FeatureGate featureKey="bulk_operations">
              <Button
                variant="outline"
                size="default"
                onClick={async () => {
                  try {
                    // Use backend API for production-ready export
                    await exportStudents('csv');
                  } catch (error) {
                    // Fallback to client-side export if backend fails
                    const exportData = (students || []).map(s => {
                      // Get primary guardian info
                      const primaryGuardian = s.student_guardians?.[0]?.guardians;
                      return {
                        id: s.id,
                        admission_number: s.admission_number,
                        enrollment_date: s.enrollment_date,
                        status: s.current_status,
                        full_name: `${s.first_name} ${s.last_name}`,
                        date_of_birth: s.date_of_birth,
                        gender: s.gender,
                        guardian_name: primaryGuardian ? `${primaryGuardian.first_name} ${primaryGuardian.last_name}` : '',
                        guardian_phone: primaryGuardian?.phone_primary || '',
                        guardian_email: primaryGuardian?.email || '',
                        created_at: s.created_at,
                        updated_at: s.updated_at,
                      };
                    });
                    exportToCSV(exportData, "students");
                  }
                }}
                disabled={!students?.length}
                className="min-h-[56px] sm:min-h-[44px]"
              >
                <DownloadIcon className="mr-4 sm:mr-2 h-8 w-8 sm:h-4 sm:w-4" />
                <span className="text-lg sm:text-base">Export</span>
              </Button>
            </FeatureGate>
            <Button
              variant="accent"
              size="default"
              onClick={() => setIsAddDialogOpen(true)}
              className="min-h-[56px] sm:min-h-[44px]"
            >
              <AddIcon className="mr-4 sm:mr-2 h-8 w-8 sm:h-4 sm:w-4" />
              <span className="text-lg sm:text-base">Add Student</span>
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid gap-5 sm:gap-4 grid-cols-2 md:grid-cols-4">
          {statsData.map((stat, index) => (
            <Card key={index}>
              <CardHeader className="pb-4 sm:pb-3">
                <CardDescription className="text-lg sm:text-sm">{stat.label}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className={`text-5xl sm:text-3xl font-bold ${stat.color}`}>{stat.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Search and Filters */}
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-5 sm:gap-4 md:flex-row md:items-center md:justify-between">
              <div className="relative flex-1">
                <SearchIcon className="absolute left-5 sm:left-3 top-1/2 h-8 w-8 sm:h-4 sm:w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search students by name, ID, or guardian..."
                  className="pl-16 sm:pl-10 text-xl sm:text-sm min-h-[56px] sm:min-h-[44px]"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <Button
                variant="outline"
                className="w-full sm:w-auto min-h-[56px] sm:min-h-[44px] text-lg sm:text-base"
              >
                <FilterListIcon className="mr-4 sm:mr-2 h-8 w-8 sm:h-4 sm:w-4" />
                Filters
              </Button>
            </div>
          </CardHeader>

          <CardContent>
            {isLoading ? (
              <StudentsTableSkeleton count={10} />
            ) : error ? (
              <div className="text-center py-16 sm:py-8">
                <p className="text-destructive text-xl sm:text-base">Error loading students: {error.message}</p>
              </div>
            ) : !students || students.length === 0 ? (
              <div className="text-center py-16 sm:py-8">
                <p className="text-muted-foreground text-xl sm:text-base">No students found.</p>
                <Button variant="link" onClick={() => setIsAddDialogOpen(true)} className="text-xl sm:text-base min-h-[48px] sm:min-h-0">
                  Add your first student
                </Button>
              </div>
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
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                {(Array.isArray(students) ? students : []).map((student) => {
                    // Get primary guardian info
                    const primaryGuardian = student.student_guardians?.[0]?.guardians;
                    const guardianName = primaryGuardian 
                      ? `${primaryGuardian.first_name} ${primaryGuardian.last_name}` 
                      : 'N/A';
                    const guardianPhone = primaryGuardian?.phone_primary || 'N/A';
                    // Get current enrollment
                    const currentEnrollment = student.student_enrollments?.[0];
                    const className = currentEnrollment?.classes?.name || 'Not Enrolled';
                    const fullName = `${student.first_name} ${student.last_name}`;
                    
                    return (
                    <TableRow key={student.id} className="hover:bg-muted/50">
                      <TableCell className="font-medium">{student.admission_number}</TableCell>
                      <TableCell>{fullName}</TableCell>
                      <TableCell>{className}</TableCell>
                      <TableCell>{guardianName}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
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
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" aria-label="Student actions menu">
                              <MoreVertIcon className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => navigate(`/students/${student.id}/details`)}>View Details</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => navigate(`/students/${student.id}/edit`)}>Edit Info</DropdownMenuItem>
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
                            <DropdownMenuItem onClick={() => navigate(`/students/${student.id}/grades`)}>View Grades</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => navigate(`/students/${student.id}/fees`)}>Fee History</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {student.current_status === "active" ? (
                              <DropdownMenuItem
                                className="text-destructive"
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
    </div>
  );
};

export default Students;
