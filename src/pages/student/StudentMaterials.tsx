/**
 * Student Materials Page
 * View and download course resources (read-only)
 */

import { useState, useMemo } from "react";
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
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface CourseMaterial {
  id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  file_url?: string;
  storage_path?: string;
  description?: string;
  created_at: string;
  course?: {
    id: string;
    name: string;
    code: string;
  } | null;
  profiles?: {
    full_name: string;
  } | null;
}

const StudentMaterials = () => {
  const { profile } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [courseFilter, setCourseFilter] = useState<string>("all");

  // Get student ID and enrolled courses
  const { data: studentData, isLoading: studentLoading } = useQuery({
    queryKey: ["student-for-materials", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;
      const { data, error } = await supabase
        .from("students")
        .select(`
          id,
          enrollments(
            class_id,
            classes(
              id,
              name
            )
          )
        `)
        .eq("profile_id", profile.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.id,
  });

  // Get enrolled subjects via timetable_entries
  const { data: enrolledCourses, isLoading: coursesLoading } = useQuery({
    queryKey: ["student-enrolled-subjects", studentData?.enrollments],
    queryFn: async () => {
      if (!studentData?.enrollments) return [];

      const classIds = studentData.enrollments.map((e) => e.class_id).filter(Boolean);
      if (classIds.length === 0) return [];

      const { data, error } = await supabase
        .from("timetable_entries")
        .select(`
          subject_id,
          subjects(
            id,
            name,
            code
          )
        `)
        .in("class_id", classIds);

      if (error) throw error;

      // Get unique subjects
      const uniqueSubjects = new Map();
      data?.forEach((entry) => {
        if (entry.subjects) {
          uniqueSubjects.set(entry.subjects.id, entry.subjects);
        }
      });

      return Array.from(uniqueSubjects.values());
    },
    enabled: !!studentData?.enrollments,
  });


  // Get course materials
  const { data: materials, isLoading: materialsLoading } = useQuery({
    queryKey: ["student-course-materials", enrolledCourses, profile?.tenant_id],
    queryFn: async () => {
      if (!enrolledCourses || enrolledCourses.length === 0 || !profile?.tenant_id) return [];

      const courseIds = enrolledCourses.map((c) => c.id);

      const { data, error } = await supabase
        .from("course_materials")
        .select(`
          id,
          file_name,
          file_type,
          file_size,
          file_url,
          storage_path,
          description,
          created_at,
          courses(id, name, code),
          profiles:uploaded_by(full_name)
        `)
        .eq("tenant_id", profile.tenant_id)
        .in("course_id", courseIds)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data || []) as CourseMaterial[];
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
    if (fileType.includes("image")) return <ImageIcon className="h-5 w-5 text-green-600" />;
    if (fileType.includes("video")) return <VideocamIcon className="h-5 w-5 text-purple-600" />;
    if (fileType.includes("audio")) return <Music className="h-5 w-5 text-pink-600" />;
    if (fileType.includes("pdf")) return <DescriptionIcon className="h-5 w-5 text-red-600" />;
    if (fileType.includes("document") || fileType.includes("word"))
      return <DescriptionIcon className="h-5 w-5 text-blue-600" />;
    return <InsertDriveFileIcon className="h-5 w-5 text-muted-foreground" />;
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
      const { data, error } = await supabase.storage
        .from("course-materials")
        .createSignedUrl(material.storage_path, 60);

      if (error) {
        console.error("Download error:", error);
        return;
      }

      if (data?.signedUrl) {
        window.open(data.signedUrl, "_blank");
      }
    }
  };

  const isLoading = studentLoading || coursesLoading || materialsLoading;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-12 w-full" />
        <div className="space-y-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      </div>
    );
  }

  if (!studentData) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="My Courses & Materials"
          description="View and download course resources"
        />
        <Alert>
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            Student profile not found. Please contact your administrator.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Courses & Materials"
        description="View and download course resources"
      />

      {/* Enrolled Courses Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MenuBookIcon className="h-5 w-5" />
            My Courses
          </CardTitle>
          <CardDescription>Courses you are enrolled in</CardDescription>
        </CardHeader>
        <CardContent>
          {enrolledCourses && enrolledCourses.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {enrolledCourses.map((course) => (
                <Badge key={course.id} variant="outline" className="text-sm py-1 px-3">
                  {course.name} ({course.code})
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No enrolled courses found.</p>
          )}
        </CardContent>
      </Card>

      {/* Search and Filter */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search materials..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={courseFilter} onValueChange={setCourseFilter}>
              <SelectTrigger className="w-full md:w-[200px]">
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
          </div>
        </CardContent>
      </Card>

      {/* Materials List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FolderOpenIcon className="h-5 w-5" />
            Course Materials
          </CardTitle>
          <CardDescription>
            Resources and assignment briefs (read-only)
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredMaterials && filteredMaterials.length > 0 ? (
            <div className="space-y-3">
              {filteredMaterials.map((material) => (
                <div
                  key={material.id}
                  className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors"
                >
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className="p-2 bg-muted rounded-lg">
                      {getFileIcon(material.file_type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium truncate">{material.file_name}</h3>
                      {material.description && (
                        <p className="text-sm text-muted-foreground truncate">
                          {material.description}
                        </p>
                      )}
                      <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                        {material.course && (
                          <Badge variant="outline" className="text-xs">
                            {material.course.code}
                          </Badge>
                        )}
                        <span>{formatFileSize(material.file_size)}</span>
                        <span className="flex items-center gap-1">
                          <CalendarTodayIcon className="h-3 w-3" />
                          {format(new Date(material.created_at), "MMM d, yyyy")}
                        </span>
                      </div>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDownload(material)}
                  >
                    <DownloadIcon className="h-4 w-4 mr-2" />
                    Download
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <FolderOpenIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>
                {searchQuery || courseFilter !== "all"
                  ? "No materials match your search"
                  : "No course materials available yet"}
              </p>
              <p className="text-sm mt-2">
                Teachers will upload materials as they become available
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default StudentMaterials;
