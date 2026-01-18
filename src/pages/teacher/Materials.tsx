/**
 * Teacher Materials Page
 * Upload and share resources for courses
 */

import { useState, useMemo, useCallback } from "react";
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
    if (fileType.includes("image")) return <ImageIcon className="h-5 w-5 text-green-600" />;
    if (fileType.includes("video")) return <VideocamIcon className="h-5 w-5 text-purple-600" />;
    if (fileType.includes("audio")) return <MusicNoteIcon className="h-5 w-5 text-pink-600" />;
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
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="space-y-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          title="Course Materials"
          description="Upload and share resources for your courses"
        />
        <Button onClick={() => setUploadDialogOpen(true)}>
          <UploadIcon className="mr-2 h-4 w-4" />
          Upload Material
        </Button>
      </div>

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
                {(teacherCourses as Course[] | undefined)?.map((course) => (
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
            My Materials
          </CardTitle>
          <CardDescription>
            {filteredMaterials.length} material{filteredMaterials.length !== 1 ? "s" : ""} uploaded
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredMaterials.length > 0 ? (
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
                      <h3 className="font-medium truncate">{material.title || material.file_name}</h3>
                      {material.description && (
                        <p className="text-sm text-muted-foreground truncate">
                          {material.description}
                        </p>
                      )}
                      <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                        {material.courses && (
                          <Badge variant="outline" className="text-xs">
                            <MenuBookIcon className="h-3 w-3 mr-1" />
                            {material.courses.code}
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
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDownload(material)}
                    >
                      <DownloadIcon className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      onClick={() => handleDelete(material)}
                    >
                      <DeleteIcon className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <FolderOpenIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>
                {searchQuery || courseFilter !== "all"
                  ? "No materials match your search"
                  : "No materials uploaded yet"}
              </p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => setUploadDialogOpen(true)}
              >
                <UploadIcon className="mr-2 h-4 w-4" />
                Upload Your First Material
              </Button>
            </div>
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
          <div className="space-y-4 py-4">
            <div className="space-y-2">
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
            </div>

            <div className="space-y-2">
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
                  <div className="flex items-center justify-center gap-2">
                    <DescriptionIcon className="h-5 w-5 text-primary" />
                    <span className="text-sm">{uploadedFile.name}</span>
                    <span className="text-xs text-muted-foreground">
                      ({formatFileSize(uploadedFile.size)})
                    </span>
                  </div>
                ) : (
                  <>
                    <UploadIcon className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">
                      {isDragActive
                        ? "Drop file here..."
                        : "Drag & drop a file, or click to select"}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Max 50MB • PDF, DOC, PPT, images, videos
                    </p>
                  </>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description (optional)</Label>
              <Textarea
                id="description"
                placeholder="Brief description of this material..."
                value={fileDescription}
                onChange={(e) => setFileDescription(e.target.value)}
                rows={2}
              />
            </div>
          </div>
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
    </div>
  );
};

export default Materials;
