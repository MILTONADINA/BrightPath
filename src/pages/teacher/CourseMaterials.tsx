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
import Box from "@mui/material/Box";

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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  if (materialsError) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <ErrorState 
          error={materialsError} 
          title="Failed to load materials"
          message="There was an error loading the course materials. Please try again."
        />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Course Materials"
        description="Upload and manage learning materials for your courses"
      />

      {/* Summary Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Materials</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{materials?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'success.main' }}>Published</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {materials?.filter((m) => m.visibility === 'public').length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Draft</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'gray.600' }}>
              {materials?.filter((m) => m.visibility !== 'public').length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'primary.main' }}>Downloads</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>
              {0 /* Download count unavailable */}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Actions Bar */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ position: 'relative', flex: 1, maxWidth: '24rem' }}>
          <SearchIcon className="top-1/2 -translate-y-1/2" sx={{ position: 'absolute', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
          <Input
            placeholder="Search materials..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            sx={{ pl: 4.5 }}
          />
        </Box>
        <Button onClick={() => setIsUploadDialogOpen(true)}>
          <UploadFileIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Upload Material
        </Button>
      </Box>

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
                  <TableHead sx={{ textAlign: 'center' }}>Size</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Downloads</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Status</TableHead>
                  <TableHead>Uploaded</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMaterials.map((material) => (
                  <TableRow key={material.id}>
                    <TableCell>
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>{material.title}</Box>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={categoryColors[material.category]}>
                        {categoryLabels[material.category]}
                      </Badge>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {formatFileSize(material.file_size_bytes || 0)}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{0 /* Download count not available in API */}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Badge variant={material.visibility === 'public' ? "default" : "secondary"}>
                        {material.visibility === 'public' ? "Published" : "Draft"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {format(new Date(material.created_at), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Tooltip title={material.visibility === 'public' ? "Unpublish" : "Publish"}>
                        <IconButton
                          size="small"
                          onClick={() => handlePublish(material.id, material.visibility === 'public')}
                          aria-label={material.visibility === 'public' ? "Unpublish material" : "Publish material"}
                        >
                          {material.visibility === 'public' ? (
                            <VisibilityOffIcon sx={{ height: 20, width: 20 }} />
                          ) : (
                            <VisibilityIcon sx={{ height: 20, width: 20 }} />
                          )}
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Download">
                        <IconButton
                          size="small"
                          onClick={() => handleDownload(material)}
                          aria-label={`Download ${material.title}`}
                        >
                          <DownloadIcon sx={{ height: 20, width: 20 }} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <IconButton
                          size="small"
                          sx={{ color: 'error.main' }}
                          onClick={() => handleDelete(material)}
                          aria-label={`Delete ${material.title}`}
                        >
                          <DeleteIcon sx={{ height: 20, width: 20 }} />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <UploadFileIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No course materials yet</p>
              <Button
                variant="outline"
                sx={{ mt: 2 }}
                onClick={() => setIsUploadDialogOpen(true)}
              >
                Upload your first material
              </Button>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Upload Dialog */}
      <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
        <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
          <DialogHeader>
            <DialogTitle>Upload Course Material</DialogTitle>
            <DialogDescription>
              Add a new learning resource for your students
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="file">File *</Label>
              <Input
                id="file"
                type="file"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                placeholder="e.g., Chapter 1 Notes"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Brief description of the material"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
            </Box>
          </Box>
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
    </Box>
  );
}
