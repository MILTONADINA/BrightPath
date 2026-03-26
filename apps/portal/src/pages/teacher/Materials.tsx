/**
 * Teacher Materials Page
 * Upload and share resources for courses
 */

import { useState, useMemo, useCallback } from "react";
import Box from "@mui/material/Box";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DeleteIcon from "@mui/icons-material/Delete";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import ImageIcon from "@mui/icons-material/Image";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import SearchIcon from "@mui/icons-material/Search";
import UploadIcon from "@mui/icons-material/Upload";
import VideocamIcon from "@mui/icons-material/Videocam";
import MusicNoteIcon from "@mui/icons-material/MusicNote";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

interface CourseMaterial {
  id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  file_url?: string;
  storage_path?: string;
  file_path?: string;
  description?: string;
  title?: string;
  created_at: string;
  course_id: string;
  courses?: {
    id: string;
    name: string;
    code: string;
  } | null;
}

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

  // Use hooks instead of direct Supabase calls
  const { data: staffRecord } = useStaffRecord(user?.id, profile?.tenant_id);
  const { data: teacherCourses, isLoading: coursesLoading } = useTeacherClassSubjects(
    staffRecord?.id,
    profile?.tenant_id
  );
  const { data: materials, isLoading: materialsLoading } = useTeacherMaterials(staffRecord?.id);

  // Mutations using existing hooks
  const uploadMutation = useUploadCourseMaterial();
  const deleteMutation = useDeleteCourseMaterial();
  const downloadMutation = useDownloadCourseMaterial();

  // Filter materials
  const filteredMaterials = useMemo(() => {
    if (!materials) return [];

    return (materials as CourseMaterial[]).filter((material) => {
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const nameMatch = material.file_name.toLowerCase().includes(query);
        const descMatch = material.description?.toLowerCase().includes(query);
        if (!nameMatch && !descMatch) return false;
      }

      if (courseFilter !== "all" && material.course_id !== courseFilter) {
        return false;
      }

      return true;
    });
  }, [materials, searchQuery, courseFilter]);

  // File dropzone
  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      setUploadedFile(acceptedFiles[0]);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    maxFiles: 1,
    maxSize: 50 * 1024 * 1024, // 50MB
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
    resetUploadForm();
  };

  const resetUploadForm = () => {
    setSelectedCourse("");
    setFileDescription("");
    setUploadedFile(null);
  };

  const getFileIcon = (fileType: string) => {
    if (fileType.includes("image")) return <ImageIcon sx={{ height: 20, width: 20, color: "#388e3c" }} />;
    if (fileType.includes("video")) return <VideocamIcon sx={{ height: 20, width: 20, color: "secondary.dark" }} />;
    if (fileType.includes("audio")) return <MusicNoteIcon sx={{ height: 20, width: 20, color: "#e91e63" }} />;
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
        <PageHeader
          title="Course Materials"
          description="Upload and share resources for your courses"
        />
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
            My Materials
          </CardTitle>
          <CardDescription>
            {filteredMaterials.length} material{filteredMaterials.length !== 1 ? "s" : ""} uploaded
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredMaterials.length > 0 ? (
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
                      <Box component="h3" sx={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{material.title || material.file_name}</Box>
                      {material.description && (
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {material.description}
                        </Box>
                      )}
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 0.5, fontSize: '0.75rem', color: 'text.secondary' }}>
                        {material.courses && (
                          <Badge variant="outline" className="text-xs">
                            <MenuBookIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                            {material.courses.code}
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
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDownload(material)}
                    >
                      <DownloadIcon sx={{ height: 16, width: 16 }} />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      onClick={() => handleDelete(material)}
                    >
                      <DeleteIcon sx={{ height: 16, width: 16 }} />
                    </Button>
                  </Box>
                </Box>
              ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <FolderOpenIcon sx={{ height: 48, width: 48, mx: "auto", mb: 2, opacity: 0.5 }} />
              <p>
                {searchQuery || courseFilter !== "all"
                  ? "No materials match your search"
                  : "No materials uploaded yet"}
              </p>
              <Button
                variant="outline"
                sx={{ mt: 2 }}
                onClick={() => setUploadDialogOpen(true)}
              >
                <UploadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Upload Your First Material
              </Button>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Upload Dialog */}
      <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Upload Course Material</DialogTitle>
            <DialogDescription>
              Share resources with your students
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="course">Course *</Label>
              <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a course" />
                </SelectTrigger>
                <SelectContent>
                  {(teacherCourses as Course[] | undefined)?.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.name} ({course.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>File *</Label>
              <div
                {...getRootProps()}
                className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${isDragActive
                    ? "border-primary bg-primary/5"
                    : "border-muted-foreground/25 hover:border-primary/50"
                  }`}
              >
                <input {...getInputProps()} />
                {uploadedFile ? (
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
                    <DescriptionIcon sx={{ height: 20, width: 20, color: "primary.main" }} />
                    <Box component="span" sx={{ fontSize: '0.875rem' }}>{uploadedFile.name}</Box>
                    <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      ({formatFileSize(uploadedFile.size)})
                    </Box>
                  </Box>
                ) : (
                  <>
                    <UploadIcon sx={{ height: 32, width: 32, color: "text.secondary" }} />
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {isDragActive
                        ? "Drop file here..."
                        : "Drag & drop a file, or click to select"}
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                      Max 50MB - PDF, DOC, PPT, images, videos
                    </Box>
                  </>
                )}
              </div>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="description">Description (optional)</Label>
              <Textarea
                id="description"
                placeholder="Brief description of this material..."
                value={fileDescription}
                onChange={(e) => setFileDescription(e.target.value)}
                rows={2}
              />
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUploadDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleUpload}
              disabled={!uploadedFile || !selectedCourse || uploadMutation.isPending}
            >
              {uploadMutation.isPending ? "Uploading..." : "Upload"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default Materials;
