/**
 * Course Registration
 * Tertiary education course registration for students
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import SchoolIcon from "@mui/icons-material/School";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useCourseOfferings } from "@/hooks/queries/useTertiaryTVET";
import { useStudentEnrollments, useEnrollInCourse } from "@/hooks/useCourseCredits";
import { useCurrentTerm } from "@/hooks/useTeacher";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface CourseOffering {
  id: string;
  course_code: string;
  course_name: string;
  credit_hours: number;
  instructor?: string;
  schedule?: string;
  capacity: number;
  enrolled: number;
  semester: string;
}

interface Registration {
  id: string;
  course_id: string;
  course_code: string;
  course_name: string;
  credit_hours: number;
  status: "registered" | "dropped" | "completed" | "failed";
  grade?: string;
}

const statusColors: Record<string, string> = {
  registered: "bg-blue-100 text-blue-800",
  dropped: "bg-gray-100 text-gray-800",
  completed: "bg-green-100 text-green-800",
  failed: "bg-red-100 text-red-800",
};

export default function CourseRegistration() {
  const { t } = useTranslation('pages');
  const { user, error: authError } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [isRegisterDialogOpen, setIsRegisterDialogOpen] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<string>("");

  // Use existing hooks instead of inline queries
  const { data: availableCourses, isLoading: availableCoursesLoading, error: availableCoursesError } = useCourseOfferings();
  const { data: registrations, isLoading: registrationsLoading, error: registrationsError } = useStudentEnrollments(user?.id);

  // Get current term for enrollment
  const { data: currentTerm, error: currentTermError } = useCurrentTerm();

  // Enrollment mutation
  const enrollMutation = useEnrollInCourse();

  const isLoading = coursesLoading || registrationsLoading;

  const totalCredits = registrations?.reduce((sum, r) => {
    if (r.status === "registered" || r.status === "completed") {
      return sum + (r.credit_hours || 0);
    }
    return sum;
  }, 0) || 0;

  const handleRegister = () => {
    if (!selectedCourse) {
      toast.error("Please select a course");
      return;
    }
    if (!user?.id || !currentTerm?.academic_year_id || !currentTerm?.id) {
      toast.error("Missing required data for registration");
      return;
    }

    enrollMutation.mutate(
      {
        student_id: user.id,
        course_id: selectedCourse,
        academic_year_id: currentTerm.academic_year_id,
        term_id: currentTerm.id,
      },
      {
        onSuccess: () => {
          setIsRegisterDialogOpen(false);
          setSelectedCourse("");
        },
      }
    );
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
    );
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Course Registration"
        description="Register for courses and manage your academic schedule"
      />

      {/* Summary Cards */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Registered Courses</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {registrations?.filter((r) => r.status === "registered").length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Credits</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalCredits}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {registrations?.filter((r) => r.status === "completed").length || 0}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Actions */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ position: 'relative', flex: 1, maxWidth: '24rem' }}>
          <SearchIcon className="top-1/2 -translate-y-1/2" sx={{ position: 'absolute', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
          <Input
            placeholder="Search courses..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            sx={{ pl: 4.5 }}
          />
        </Box>
        <Button onClick={() => setIsRegisterDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Register Course
        </Button>
      </Box>

      {/* My Registrations */}
      <Card>
        <CardHeader>
          <CardTitle>My Registered Courses</CardTitle>
          <CardDescription>Current semester course registrations</CardDescription>
        </CardHeader>
        <CardContent>
          {registrations && registrations.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Course Name</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Credits</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Status</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Grade</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {registrations.map((reg) => (
                  <TableRow key={reg.id}>
                    <TableCell sx={{ fontFamily: 'monospace' }}>{reg.course_code}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{reg.course_name}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{reg.credit_hours}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Badge className={statusColors[reg.status] || "bg-gray-100"}>
                        {reg.status}
                      </Badge>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {reg.grade || "-"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <SchoolIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No courses registered yet</p>
              <Button
                variant="outline"
                sx={{ mt: 2 }}
                onClick={() => setIsRegisterDialogOpen(true)}
              >
                Register for courses
              </Button>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Register Dialog */}
      <Dialog open={isRegisterDialogOpen} onOpenChange={setIsRegisterDialogOpen}>
        <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
          <DialogHeader>
            <DialogTitle>Register for Course</DialogTitle>
            <DialogDescription>
              Select a course to add to your schedule
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="course">Available Courses</Label>
              <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a course" />
                </SelectTrigger>
                <SelectContent>
                  {availableCourses?.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.course_code} - {course.course_name} ({course.credit_hours} cr)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsRegisterDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleRegister}>
              <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Register
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
