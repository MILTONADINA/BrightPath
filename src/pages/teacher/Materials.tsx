/**
 * Teacher Materials Page
 * Upload and share resources for courses
 */

import { useState, useMemo, useCallback } from "react";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DeleteIcon from "@mui/icons-material/Delete";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import ImageIcon from "@mui/icons-material/Image";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import SearchIcon from "@mui/icons-material/Search";
import UploadIcon from "@mui/icons-material/Upload";
import VideocamIcon from "@mui/icons-material/Videocam";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import { backendApi } from "@/lib/backend-api";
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

interface CourseMaterial {
  id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  file_url?: string;
  storage_path?: string;
  description?: string;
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
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<string>("");
  const [fileDescription, setFileDescription] = useState("");
  const [uploadedFile, setUploadedFile] = useState<InsertDriveFileIcon | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Get teacher's subjects (formerly courses) via timetable_entries
  const { data: teacherCourses, isLoading: coursesLoading } = useQuery({
    queryKey: ["teacher-subjects", user?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!user?.id || !profile?.tenant_id) return [];

      // First, get the staff record for this user
      const { data: staffRecord, error: staffError } = await supabase
        .from("staff")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (staffError || !staffRecord) {
        console.warn("No staff record found for user");
        return [];
      }

      const { data: entries, error } = await supabase
        .from("timetable_entries")
        .select(`
          subject_id,
          subjects(id, name, code)
        `)
        .eq("teacher_id", staffRecord.id);

      if (error) throw error;

      // Get unique subjects
      const uniqueSubjects = new Map<string, Course>();
      type EntryWithSubject = { subject_id: string; subjects?: Course | null };
      (entries as EntryWithSubject[] | null)?.forEach((entry) => {
        if (entry.subjects) {
          uniqueSubjects.set(entry.subjects.id, entry.subjects);
        }
      });

      return Array.from(uniqueSubjects.values()).sort((a, b) =>
        a.name.localeCompare(b.name)
      );
    },
    enabled: !!user?.id && !!profile?.tenant_id,
  });


  // Get materials uploaded by this teacher
  const { data: materials, isLoading: materialsLoading } = useQuery({
    queryKey: ["teacher-materials", user?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!user?.id || !profile?.tenant_id) return [];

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
          course_id,
          courses(id, name, code)
        `)
        .eq("uploaded_by", user.id)
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data || []) as CourseMaterial[];
    },
    enabled: !!user?.id && !!profile?.tenant_id,
  });

  // Delete material mutation
  const deleteMaterial = useMutation({
    mutationFn: async (material: CourseMaterial) => {
      // Delete from storage if path exists
      if (material.storage_path) {
        const { error: storageError } = await supabase.storage
          .from("course-materials")
          .remove([material.storage_path]);
        if (storageError) console.error("Storage delete error:", storageError);
      }

      // Delete from database
      const { error } = await supabase
        .from("course_materials")
        .delete()
        .eq("id", material.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teacher-materials"] });
      toast.success("Material deleted successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete: ${error.message}`);
    },
  });

  // Filter materials
  const filteredMaterials = useMemo(() => {
    if (!materials) return [];

    return materials.filter((material) => {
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
    if (!uploadedFile || !selectedCourse || !user?.id || !profile?.tenant_id) {
      toast.error("Please select a course and file");
      return;
    }

    setIsUploading(true);

    try {
      // Upload to storage
      const fileName = `${Date.now()}-${uploadedFile.name}`;
      const storagePath = `${profile.tenant_id}/${selectedCourse}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("course-materials")
        .upload(storagePath, uploadedFile);

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: urlData } = supabase.storage
        .from("course-materials")
        .getPublicUrl(storagePath);

      // Create database record
      const { error: dbError } = await supabase.from("course_materials").insert({
        tenant_id: profile.tenant_id,
        school_id: profile.school_id,
        course_id: selectedCourse,
        uploaded_by: user.id,
        file_name: uploadedFile.name,
        file_type: uploadedFile.type,
        file_size: uploadedFile.size,
        file_url: urlData.publicUrl,
        storage_path: storagePath,
        description: fileDescription || null,
      });

      if (dbError) throw dbError;

      queryClient.invalidateQueries({ queryKey: ["teacher-materials"] });
      toast.success("Material uploaded successfully");
      setUploadDialogOpen(false);
      resetUploadForm();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Upload failed";
      toast.error(message);
    } finally {
      setIsUploading(false);
    }
  };

  const resetUploadForm = () => {
    setSelectedCourse("");
    setFileDescription("");
    setUploadedFile(null);
  };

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
    }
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
                {teacherCourses?.map((course) => (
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
                      <h3 className="font-medium truncate">{material.file_name}</h3>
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
                      onClick={() => deleteMaterial.mutate(material)}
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
                  {teacherCourses?.map((course) => (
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
              disabled={!uploadedFile || !selectedCourse || isUploading}
            >
              {isUploading ? "Uploading..." : "Upload"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Materials;
