/**
 * Student Materials Page
 * View and download course resources (read-only)
 */

import { useState, useMemo } from "react";
import Box from "@mui/material/Box";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import SearchIcon from "@mui/icons-material/Search";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { studentPortalService, type CourseMaterial } from "@/lib/api/student-portal";
import { downloadCourseMaterial } from "@/lib/api/lms";
import { toast } from "sonner";
import { StudentMaterialsList } from "./StudentMaterialsList";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { prodConsole } from "@/lib/production-logger";



const StudentMaterials = () => {
  const { profile } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [courseFilter, setCourseFilter] = useState<string>("all");

  // Get student ID and enrolled courses
  const {
    data: studentData,
    isLoading: studentLoading,
    error: profileError,
    refetch: refetchProfile,
  } = useQuery({
    queryKey: ["student-for-materials", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;
      return studentPortalService.getStudentProfile(profile.id);
    },
    enabled: !!profile?.id,
  });

  // Get enrolled subjects via timetable_entries
  const {
    data: enrolledCourses,
    isLoading: coursesLoading,
    error: coursesError,
    refetch: refetchCourses,
  } = useQuery({
    queryKey: ["student-enrolled-subjects", studentData?.student_enrollments],
    queryFn: async () => {
      if (!studentData?.student_enrollments) return [];

      const classIds = studentData.student_enrollments.map((e) => e.class_section_id).filter(Boolean);
      if (classIds.length === 0) return [];

      const data = await studentPortalService.getLegacyTimetableEntries(classIds);

      // Get unique subjects
      const uniqueSubjects = new Map();
      data?.forEach((entry) => {
        if (entry.subjects) {
          uniqueSubjects.set(entry.subjects.id, entry.subjects);
        }
      });

      return Array.from(uniqueSubjects.values());
    },
    enabled: !!studentData?.student_enrollments,
  });


  // Get course materials
  const {
    data: materials,
    isLoading: materialsLoading,
    error: materialsError,
    refetch: refetchMaterials,
  } = useQuery({
    queryKey: ["student-course-materials", enrolledCourses, profile?.tenant_id],
    queryFn: async () => {
      if (!enrolledCourses || enrolledCourses.length === 0 || !profile?.tenant_id) return [];

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const courseIds = enrolledCourses.map((c: any) => c.id);
      return studentPortalService.getCourseMaterials(courseIds, profile.tenant_id);
    },
    enabled: !!enrolledCourses && enrolledCourses.length > 0 && !!profile?.tenant_id,
  });

  // Filter materials
  const filteredMaterials = useMemo(() => {
    if (!materials) return [];

    return materials.filter((material) => {
      // Search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const nameMatch = material.file_name.toLowerCase().includes(query);
        const descMatch = material.description?.toLowerCase().includes(query);
        const courseMatch = material.course?.name.toLowerCase().includes(query);
        if (!nameMatch && !descMatch && !courseMatch) return false;
      }

      // Course filter
      if (courseFilter !== "all" && material.course?.id !== courseFilter) {
        return false;
      }

      return true;
    });
  }, [materials, searchQuery, courseFilter]);

  // INV-STORAGE-006: a stored file is fetched through the backend, which
  // authorizes THIS material for the learner (published to an enrolled class
  // or course) and mints a short-lived capability; a hyperlink opens as-is.
  const handleDownload = async (material: CourseMaterial) => {
    if (material.has_file) {
      try {
        const url = await downloadCourseMaterial(material.id);
        window.open(url, "_blank", "noopener,noreferrer");
      } catch (error: unknown) {
        prodConsole.error("[StudentMaterials] Failed to open material:", error);
        toast.error(
          `Failed to open material: ${error instanceof Error ? error.message : "unknown error"}`,
        );
      }
    } else if (material.external_url) {
      window.open(material.external_url, "_blank", "noopener,noreferrer");
    }
  };

  const isLoading = studentLoading || coursesLoading || materialsLoading;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Skeleton sx={{ height: 48, width: '100%' }} />
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Skeleton sx={{ height: 96 }} />
          <Skeleton sx={{ height: 96 }} />
          <Skeleton sx={{ height: 96 }} />
        </Box>
      </Box>
    );
  }

  const readError = profileError || coursesError || materialsError;
  // INV-TRUTH-001: failed profile/course/material reads are not a missing
  // student, no enrolments, or a genuinely empty material library.
  if (readError) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader
          title="My Courses & Materials"
          description="View and download course resources"
        />
        <ErrorState
          error={readError}
          retry={() => void Promise.all([refetchProfile(), refetchCourses(), refetchMaterials()])}
        />
      </Box>
    );
  }

  if (!studentData) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader
          title="My Courses & Materials"
          description="View and download course resources"
        />
        <Alert>
          <ErrorIcon sx={{ fontSize: 16 }} />
          <AlertDescription>
            Student profile not found. Please contact your administrator.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="My Courses & Materials"
        description="View and download course resources"
      />

      {/* Enrolled Courses Overview */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <MenuBookIcon sx={{ fontSize: 20 }} />
            My Courses
          </CardTitle>
          <CardDescription>Courses you are enrolled in</CardDescription>
        </CardHeader>
        <CardContent>
          {enrolledCourses && enrolledCourses.length > 0 ? (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {enrolledCourses.map((course) => (
                <Badge key={course.id} variant="outline" sx={{ py: 0.5, px: 1.5, fontSize: '0.875rem' }}>
                  {course.name} ({course.code})
                </Badge>
              ))}
            </Box>
          ) : (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No enrolled courses found.</Box>
          )}
        </CardContent>
      </Card>

      {/* Search and Filter */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2 }}>
            <Box sx={{ position: 'relative', flex: 1 }}>
              <SearchIcon sx={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', left: 12, fontSize: 16, color: "text.secondary" }} />
              <Input
                placeholder="Search materials..."
                value={searchQuery}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
                sx={{ pl: 5 }}
              />
            </Box>
            <Select value={courseFilter} onValueChange={setCourseFilter}>
              <SelectTrigger sx={{ width: { xs: '100%', md: 200 } }}>
                <SelectValue placeholder="All Courses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Courses</SelectItem>
                {enrolledCourses?.map((course) => (
                  <SelectItem key={course.id} value={course.id}>
                    {course.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </CardContent>
      </Card>

      {/* Materials List */}
      <StudentMaterialsList
        materials={filteredMaterials}
        searchQuery={searchQuery}
        courseFilter={courseFilter}
        onDownload={(material) => { void handleDownload(material); }}
      />
    </Box>
  );
};

export default StudentMaterials;
