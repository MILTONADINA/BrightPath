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
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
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
    <div className="space-y-6">
      <PageHeader
        title="Course Registration"
        description="Register for courses and manage your academic schedule"
      />

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Registered Courses</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {registrations?.filter((r) => r.status === "registered").length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Credits</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalCredits}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {registrations?.filter((r) => r.status === "completed").length || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search courses..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button onClick={() => setIsRegisterDialogOpen(true)}>
          <AddIcon className="mr-2 h-4 w-4" />
          Register Course
        </Button>
      </div>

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
                  <TableHead className="text-center">Credits</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead className="text-center">Grade</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {registrations.map((reg) => (
                  <TableRow key={reg.id}>
                    <TableCell className="font-mono">{reg.course_code}</TableCell>
                    <TableCell className="font-medium">{reg.course_name}</TableCell>
                    <TableCell className="text-center">{reg.credit_hours}</TableCell>
                    <TableCell className="text-center">
                      <Badge className={statusColors[reg.status] || "bg-gray-100"}>
                        {reg.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      {reg.grade || "-"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <SchoolIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No courses registered yet</p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => setIsRegisterDialogOpen(true)}
              >
                Register for courses
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Register Dialog */}
      <Dialog open={isRegisterDialogOpen} onOpenChange={setIsRegisterDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Register for Course</DialogTitle>
            <DialogDescription>
              Select a course to add to your schedule
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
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
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsRegisterDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleRegister}>
              <CheckCircleIcon className="mr-2 h-4 w-4" />
              Register
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
