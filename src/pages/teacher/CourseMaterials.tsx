/**
 * Course Materials
 * Upload and manage course materials for students
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import SearchIcon from "@mui/icons-material/Search";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import DownloadIcon from "@mui/icons-material/Download";
import DeleteIcon from "@mui/icons-material/Delete";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import CircularProgress from "@mui/material/CircularProgress";
import { IconButton, Tooltip } from "@mui/material";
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
import { Textarea } from "@/components/ui/textarea";
import {
  useCourseMaterials,
  useUploadCourseMaterial,
  usePublishCourseMaterial,
  useDeleteCourseMaterial,
  useDownloadCourseMaterial,
} from "@/hooks/useCourseMaterials";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

const categoryColors: Record<string, string> = {
  notes: "bg-blue-100 text-blue-800",
  assignment: "bg-purple-100 text-purple-800",
  past_paper: "bg-orange-100 text-orange-800",
  reference: "bg-green-100 text-green-800",
  other: "bg-gray-100 text-gray-800",
};

const categoryLabels: Record<string, string> = {
  notes: "Notes",
  assignment: "Assignment",
  past_paper: "Past Paper",
  reference: "Reference",
  other: "Other",
};

export default function CourseMaterials() {
  const { t } = useTranslation('pages');
  const [searchQuery, setSearchQuery] = useState("");
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    category: "notes" as "notes" | "assignment" | "past_paper" | "reference" | "other",
    course_id: null as string | null,
    class_id: null as string | null,
    term_id: null as string | null,
    is_published: false,
  });

  const { data: materials, isLoading, error: materialsError } = useCourseMaterials();
  const uploadMutation = useUploadCourseMaterial();
  const publishMutation = usePublishCourseMaterial();
  const deleteMutation = useDeleteCourseMaterial();
  const downloadMutation = useDownloadCourseMaterial();

  const filteredMaterials = materials?.filter(
    (m) =>
      m.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleUpload = () => {
    if (!selectedFile || !formData.title) {
      return;
    }

    uploadMutation.mutate({
      file: selectedFile,
      metadata: {
        title: formData.title,
        description: formData.description || null,
        category: formData.category,
        course_id: formData.course_id,
        class_id: formData.class_id,
        term_id: formData.term_id,
        is_published: formData.is_published,
        published_at: formData.is_published ? new Date().toISOString() : null,
        uploaded_by: null,
      },
    });

    setIsUploadDialogOpen(false);
    resetForm();
  };

  const handlePublish = (id: string, currentState: boolean) => {
    publishMutation.mutate({ id, isPublished: !currentState });
  };

  const handleDownload = (material: typeof materials extends (infer T)[] | undefined ? T : never) => {
    downloadMutation.mutate({
      id: material.id,
      filePath: material.file_url || "",
      fileName: material.title,
    });
  };

  const handleDelete = (material: typeof materials extends (infer T)[] | undefined ? T : never) => {
    if (window.confirm("Are you sure you want to delete this material?")) {
      deleteMutation.mutate({ id: material.id, filePath: material.file_url || "" });
    }
  };

  const resetForm = () => {
    setSelectedFile(null);
    setFormData({
      title: "",
      description: "",
      category: "notes",
      course_id: null,
      class_id: null,
      term_id: null,
      is_published: false,
    });
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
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
        title="Course Materials"
        description="Upload and manage learning materials for your courses"
      />

      {/* Summary Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Materials</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{materials?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-green-600">Published</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {materials?.filter((m) => m.visibility === 'public').length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Draft</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-600">
              {materials?.filter((m) => m.visibility !== 'public').length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-blue-600">Downloads</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {0 /* Download count unavailable */}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Actions Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search materials..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button onClick={() => setIsUploadDialogOpen(true)}>
          <UploadFileIcon className="mr-2 h-4 w-4" />
          Upload Material
        </Button>
      </div>

      {/* Materials Table */}
      <Card>
        <CardHeader>
          <CardTitle>All Materials</CardTitle>
          <CardDescription>Manage your course materials</CardDescription>
        </CardHeader>
        <CardContent>
          {filteredMaterials && filteredMaterials.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-center">Size</TableHead>
                  <TableHead className="text-center">Downloads</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead>Uploaded</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMaterials.map((material) => (
                  <TableRow key={material.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{material.title}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={categoryColors[material.category]}>
                        {categoryLabels[material.category]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      {formatFileSize(material.file_size_bytes || 0)}
                    </TableCell>
                    <TableCell className="text-center">{0 /* Download count not available in API */}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant={material.visibility === 'public' ? "default" : "secondary"}>
                        {material.visibility === 'public' ? "Published" : "Draft"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {format(new Date(material.created_at), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell className="text-right">
                      <Tooltip title={material.visibility === 'public' ? "Unpublish" : "Publish"}>
                        <IconButton
                          size="small"
                          onClick={() => handlePublish(material.id, material.visibility === 'public')}
                          aria-label={material.visibility === 'public' ? "Unpublish material" : "Publish material"}
                        >
                          {material.visibility === 'public' ? (
                            <VisibilityOffIcon className="h-5 w-5" />
                          ) : (
                            <VisibilityIcon className="h-5 w-5" />
                          )}
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Download">
                        <IconButton
                          size="small"
                          onClick={() => handleDownload(material)}
                          aria-label={`Download ${material.title}`}
                        >
                          <DownloadIcon className="h-5 w-5" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <IconButton
                          size="small"
                          className="text-destructive"
                          onClick={() => handleDelete(material)}
                          aria-label={`Delete ${material.title}`}
                        >
                          <DeleteIcon className="h-5 w-5" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <UploadFileIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No course materials yet</p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => setIsUploadDialogOpen(true)}
              >
                Upload your first material
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Upload Dialog */}
      <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Upload Course Material</DialogTitle>
            <DialogDescription>
              Add a new learning resource for your students
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="file">File *</Label>
              <Input
                id="file"
                type="file"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                placeholder="e.g., Chapter 1 Notes"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Brief description of the material"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <Select
                value={formData.category}
                onValueChange={(value: typeof formData.category) =>
                  setFormData({ ...formData, category: value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="notes">Notes</SelectItem>
                  <SelectItem value="assignment">Assignment</SelectItem>
                  <SelectItem value="past_paper">Past Paper</SelectItem>
                  <SelectItem value="reference">Reference</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsUploadDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleUpload} disabled={uploadMutation.isPending}>
              {uploadMutation.isPending ? "Uploading..." : "Upload"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
