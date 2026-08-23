/**
 * Teacher Materials Page
 * Upload and share resources for courses
 */

import { useState, useMemo, useCallback } from "react";
import Box from "@mui/material/Box";
import { ErrorState } from '@/components/shared/ErrorState';
import SearchIcon from "@mui/icons-material/Search";
import UploadIcon from "@mui/icons-material/Upload";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";
import {
  useStaffRecord,
  useTeacherClassSubjects,
  useTeacherMaterials,
} from "@/hooks/useTeacher";
import {
  useUploadCourseMaterial,
  useDeleteCourseMaterial,
  useDownloadCourseMaterial,
} from "@/hooks/useCourseMaterials";
import { MaterialsListCard } from "./MaterialsList";
import { type CourseMaterial } from "./MaterialsList.helpers";
import { MaterialUploadDialog } from "./MaterialUploadDialog";

interface Course {
  id: string;
  name: string;
  code: string;
}

const Materials = () => {
  const { user, profile } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<string>("");
  const [fileDescription, setFileDescription] = useState("");
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);

  const { data: staffRecord, error: staffError, refetch: refetchStaff } = useStaffRecord(user?.id, profile?.tenant_id);
  const { data: teacherCourses, isLoading: coursesLoading, error: coursesError, refetch: refetchCourses } = useTeacherClassSubjects(
    staffRecord?.id,
    profile?.tenant_id
  );
  const { data: materials, isLoading: materialsLoading, error: materialsError, refetch: refetchMaterials } = useTeacherMaterials(staffRecord?.id);

  const uploadMutation = useUploadCourseMaterial();
  const deleteMutation = useDeleteCourseMaterial();
  const downloadMutation = useDownloadCourseMaterial();

  const filteredMaterials = useMemo(() => {
    if (!materials) return [];
    return (materials as CourseMaterial[]).filter((material) => {
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const nameMatch = material.file_name.toLowerCase().includes(query);
        const descMatch = material.description?.toLowerCase().includes(query);
        if (!nameMatch && !descMatch) return false;
      }
      if (courseFilter !== "all" && material.course_id !== courseFilter) return false;
      return true;
    });
  }, [materials, searchQuery, courseFilter]);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) setUploadedFile(acceptedFiles[0]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    maxFiles: 1,
    maxSize: 50 * 1024 * 1024,
    accept: {
      "application/pdf": [".pdf"],
      "application/msword": [".doc"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
      "application/vnd.ms-powerpoint": [".ppt"],
      "application/vnd.openxmlformats-officedocument.presentationml.presentation": [".pptx"],
      "image/*": [".jpg", ".jpeg", ".png", ".gif"],
      "video/*": [".mp4", ".webm"],
      "audio/*": [".mp3", ".wav"],
    },
  });

  const handleUpload = async () => {
    if (!uploadedFile || !selectedCourse) {
      toast.error("Please select a course and file");
      return;
    }
    uploadMutation.mutate({
      file: uploadedFile,
      metadata: {
        course_id: selectedCourse,
        class_id: null,
        title: uploadedFile.name,
        description: fileDescription || null,
        category: "notes",
        term_id: null,
        is_published: true,
        published_at: new Date().toISOString(),
        uploaded_by: user?.id || null,
      },
    });
    setUploadDialogOpen(false);
    setSelectedCourse("");
    setFileDescription("");
    setUploadedFile(null);
  };

  const handleDownload = async (material: CourseMaterial) => {
    if (material.file_path || material.storage_path) {
      downloadMutation.mutate({
        id: material.id,
        filePath: material.file_path || material.storage_path || "",
        fileName: material.file_name,
      });
    } else if (material.file_url) {
      window.open(material.file_url, "_blank");
    }
  };

  const handleDelete = (material: CourseMaterial) => {
    deleteMutation.mutate({
      id: material.id,
      filePath: material.file_path || material.storage_path || "",
    });
  };

  const isLoading = coursesLoading || materialsLoading;

  const readError = staffError || coursesError || materialsError;
  // INV-TRUTH-001: failed staff/class/material reads are unavailable, not an empty library.
  if (readError) return <ErrorState error={readError} retry={() => { void refetchStaff(); if (staffRecord?.id) { void refetchCourses(); void refetchMaterials(); } }} />;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Skeleton sx={{ height: 96 }} />
          <Skeleton sx={{ height: 96 }} />
          <Skeleton sx={{ height: 96 }} />
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader title="Course Materials" description="Upload and share resources for your courses" />
        <Button onClick={() => setUploadDialogOpen(true)}>
          <UploadIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Upload Material
        </Button>
      </Box>

      {/* Search and Filter */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2 }}>
            <Box sx={{ position: 'relative', flex: 1 }}>
              <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: "text.secondary" }} />
              <Input
                placeholder="Search materials..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                sx={{ pl: '40px' }}
              />
            </Box>
            <Select value={courseFilter} onValueChange={setCourseFilter}>
              <SelectTrigger className="md:w-[200px]" sx={{ width: '100%' }}>
                <SelectValue placeholder="All Courses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Courses</SelectItem>
                {(teacherCourses as Course[] | undefined)?.map((course) => (
                  <SelectItem key={course.id} value={course.id}>{course.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </CardContent>
      </Card>

      <MaterialsListCard
        materials={filteredMaterials}
        searchQuery={searchQuery}
        courseFilter={courseFilter}
        onDownload={handleDownload}
        onDelete={handleDelete}
        onOpenUpload={() => setUploadDialogOpen(true)}
      />

      <MaterialUploadDialog
        open={uploadDialogOpen}
        onOpenChange={setUploadDialogOpen}
        courses={teacherCourses as Course[] | undefined}
        selectedCourse={selectedCourse}
        setSelectedCourse={setSelectedCourse}
        fileDescription={fileDescription}
        setFileDescription={setFileDescription}
        uploadedFile={uploadedFile}
        getRootProps={getRootProps}
        getInputProps={getInputProps}
        isDragActive={isDragActive}
        onUpload={handleUpload}
        isPending={uploadMutation.isPending}
      />
    </Box>
  );
};

export default Materials;
