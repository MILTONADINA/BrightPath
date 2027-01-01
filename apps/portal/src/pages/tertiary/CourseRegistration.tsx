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
import { useIsOperationAdmitted } from "@/components/navigation/capability-projection/useCapabilityProjection";
import RegistrationDesk from "./registration-desk/RegistrationDesk";
import { useCourseOfferings } from "@/hooks/queries/useTertiaryTVET";
import { useStudentEnrollments } from "@/hooks/useCourseCredits";

import Box from "@mui/material/Box";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";

const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
  enrolled: "secondary",
  withdrawn: "outline",
  completed: "success",
  failed: "destructive",
};

/**
 * The registrar's screen for a holder of the submit grant; everyone else keeps
 * their own course list.
 */
export default function CourseRegistration() {
  const holdsSubmit = useIsOperationAdmitted("TERTIARY_REGISTRATION_SUBMIT");
  return holdsSubmit ? <RegistrationDesk /> : <MyCourses />;
}

function MyCourses() {
  const { user, } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [isRegisterDialogOpen, setIsRegisterDialogOpen] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<string>("");

  // Use existing hooks instead of inline queries
  const { data: availableCourses, isLoading: coursesLoading } = useCourseOfferings();
  const { data: registrations, isLoading: registrationsLoading, error, hasNextPage, isFetchingNextPage, fetchNextPage, total, complete } = useStudentEnrollments(user?.id);

  const isLoading = coursesLoading || registrationsLoading;

  // `searchQuery` used to be captured into state and read by nothing — the
  // "Search courses..." box below looked operable while the table rendered every
  // registration unfiltered. Filter the TABLE only: the three summary cards above
  // are totals for the whole semester and must not shrink as you type.
  const courseQuery = searchQuery.trim().toLowerCase();
  const visibleRegistrations = (registrations ?? []).filter(
    (r) =>
      !courseQuery ||
      `${r.course_code ?? ""} ${r.course_name ?? ""}`.toLowerCase().includes(courseQuery)
  );

  const totalCredits = registrations?.reduce((sum, r) => {
    if (r.status === "enrolled" || r.status === "completed") {
      return sum + (r.credit_hours || 0);
    }
    return sum;
  }, 0) || 0;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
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
              {complete === false ? "—" : registrations?.filter((r) => r.status === "enrolled").length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Credits</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{complete === false ? "—" : totalCredits}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {complete === false ? "—" : registrations?.filter((r) => r.status === "completed").length || 0}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Actions */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ position: 'relative', flex: 1, maxWidth: '24rem' }}>
          <SearchIcon sx={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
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
          {/* The heading must say when the list is filtered, or a search miss is
              indistinguishable from "you are not registered for that course". */}
          <CardTitle>{courseQuery ? `Registered courses matching "${searchQuery.trim()}"` : "My Registered Courses"}</CardTitle>
          <CardDescription>
            {courseQuery
              ? `${visibleRegistrations.length} of ${total ?? (registrations ?? []).length} registrations`
              : "Current semester course registrations"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {visibleRegistrations.length > 0 ? (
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
                {visibleRegistrations.map((reg) => (
                  <TableRow key={reg.id}>
                    <TableCell sx={{ fontFamily: 'monospace' }}>{reg.course_code}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{reg.course_name}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{reg.credit_hours}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Badge variant={statusColors[reg.status] || "outline"}>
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
              <p>{courseQuery ? `No registered course matches "${searchQuery.trim()}"` : "No courses registered yet"}</p>
              {!courseQuery && (
                <Button
                  variant="outline"
                  sx={{ mt: 2 }}
                  onClick={() => setIsRegisterDialogOpen(true)}
                >
                  Register for courses
                </Button>
              )}
            </Box>
          )}
          {hasNextPage && (
            <Button variant="outline" sx={{ mt: 2 }} disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
              Load more
            </Button>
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
            <Alert severity="info">
              <AlertTitle>Coming soon</AlertTitle>
              Online self-registration for tertiary course offerings is being
              finalised. Please contact the registrar's office to register for
              now.
            </Alert>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="course">Available Courses</Label>
              <Select value={selectedCourse} onValueChange={setSelectedCourse} disabled>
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
            <Button disabled>
              <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Register
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
