/**
 * Student Materials Page
 * View and download course resources (read-only)
 */

import { useState, useMemo } from "react";
import Box from "@mui/material/Box";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import ImageIcon from "@mui/icons-material/Image";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import SearchIcon from "@mui/icons-material/Search";
import VideocamIcon from "@mui/icons-material/Videocam";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import { studentPortalService, type CourseMaterial } from "@/lib/api/student-portal";
import { format } from "date-fns";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";



const StudentMaterials = () => {
  const { profile } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [courseFilter, setCourseFilter] = useState<string>("all");

  // Get student ID and enrolled courses
  const { data: studentData, isLoading: studentLoading } = useQuery({
    queryKey: ["student-for-materials", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;
      return studentPortalService.getStudentProfile(profile.id);
    },
    enabled: !!profile?.id,
  });

  // Get enrolled subjects via timetable_entries
  const { data: enrolledCourses, isLoading: coursesLoading } = useQuery({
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
  const { data: materials, isLoading: materialsLoading } = useQuery({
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

  const getFileIcon = (fileType: string) => {
    if (fileType.includes("image")) return <ImageIcon sx={{ height: 20, width: 20, color: "#388e3c" }} />;
    if (fileType.includes("video")) return <VideocamIcon sx={{ height: 20, width: 20, color: "secondary.dark" }} />;
    if (fileType.includes("audio")) return <ImageIcon sx={{ height: 20, width: 20, color: "#e91e63" }} />; // Fallback icon
    if (fileType.includes("pdf")) return <DescriptionIcon sx={{ height: 20, width: 20, color: "error.main" }} />;
    if (fileType.includes("document") || fileType.includes("word"))
      return <DescriptionIcon sx={{ height: 20, width: 20, color: "primary.main" }} />;
    return <InsertDriveFileIcon sx={{ height: 20, width: 20, color: "text.secondary" }} />;
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleDownload = async (material: CourseMaterial) => {
    if (material.file_url) {
      window.open(material.file_url, "_blank");
    } else if (material.storage_path) {
      // Get signed URL from Supabase storage
      const signedUrl = await studentPortalService.getSignedUrl(material.storage_path);
      if (signedUrl) {
        window.open(signedUrl, "_blank");
      }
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

  if (!studentData) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader
          title="My Courses & Materials"
          description="View and download course resources"
        />
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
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
            <MenuBookIcon sx={{ height: 20, width: 20 }} />
            My Courses
          </CardTitle>
          <CardDescription>Courses you are enrolled in</CardDescription>
        </CardHeader>
        <CardContent>
          {enrolledCourses && enrolledCourses.length > 0 ? (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {enrolledCourses.map((course) => (
                <Badge key={course.id} variant="outline" className="text-sm" sx={{ py: 0.5, px: 1.5 }}>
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
              <SearchIcon sx={{ height: 16, width: 16, color: "text.secondary" }} />
              <Input
                placeholder="Search materials..."
                value={searchQuery}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
                sx={{ pl: 5 }}
              />
            </Box>
            <Select value={courseFilter} onValueChange={setCourseFilter}>
              <SelectTrigger className="md:w-[200px]" sx={{ width: '100%' }}>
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
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <FolderOpenIcon sx={{ height: 20, width: 20 }} />
            Course Materials
          </CardTitle>
          <CardDescription>
            Resources and assignment briefs (read-only)
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredMaterials && filteredMaterials.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {filteredMaterials.map((material) => (
                <Box
                  key={material.id}
                  sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 2, '&:hover': { bgcolor: 'action.hover' }, transition: 'background-color 0.2s' }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flex: 1, minWidth: 0 }}>
                    <Box sx={{ p: 1, bgcolor: 'action.hover', borderRadius: 2 }}>
                      {getFileIcon(material.file_type)}
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Box component="h3" sx={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{material.file_name}</Box>
                      {material.description && (
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {material.description}
                        </Box>
                      )}
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 0.5, fontSize: '0.75rem', color: 'text.secondary' }}>
                        {material.course && (
                          <Badge variant="outline" className="text-xs">
                            {material.course.code}
                          </Badge>
                        )}
                        <span>{formatFileSize(material.file_size)}</span>
                        <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <CalendarTodayIcon sx={{ height: 12, width: 12 }} />
                          {format(new Date(material.created_at), "MMM d, yyyy")}
                        </Box>
                      </Box>
                    </Box>
                  </Box>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDownload(material)}
                  >
                    <DownloadIcon sx={{ height: 16, width: 16, mr: 1.0 }} />
                    Download
                  </Button>
                </Box>
              ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <FolderOpenIcon sx={{ height: 48, width: 48, mx: "auto", mb: 2, opacity: 0.5 }} />
              <p>
                {searchQuery || courseFilter !== "all"
                  ? "No materials match your search"
                  : "No course materials available yet"}
              </p>
              <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>
                Teachers will upload materials as they become available
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
};

export default StudentMaterials;
