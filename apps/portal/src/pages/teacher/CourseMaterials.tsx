/**
 * Course Materials
 * Upload and manage course materials for students
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import SearchIcon from "@mui/icons-material/Search";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useCourseMaterials,
  useUploadCourseMaterial,
  usePublishCourseMaterial,
  useDeleteCourseMaterial,
  useDownloadCourseMaterial,
} from "@/hooks/useCourseMaterials";
import Box from "@mui/material/Box";
import { MaterialsTable } from "./MaterialsTable";
import { UploadMaterialDialog, type MaterialFormData } from "./UploadMaterialDialog";
import { portalFileUploadsInBuild } from "@/lib/files/portal-upload-gate";

export default function CourseMaterials() {
  const [searchQuery, setSearchQuery] = useState("");
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  // G4.5: no upload control or dialog in a release build (OWNER-FILE-001).
  const uploadsInBuild = portalFileUploadsInBuild();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [formData, setFormData] = useState<MaterialFormData>({
    title: "",
    description: "",
    category: "notes",
    course_id: null,
    class_id: null,
    term_id: null,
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
    if (!selectedFile || !formData.title) return;
    uploadMutation.mutate({
      file: selectedFile,
      metadata: {
        title: formData.title,
        description: formData.description || null,
        category: formData.category === "other" ? "other" : "document",
        course_id: formData.course_id,
        class_id: formData.class_id,
        is_published: formData.is_published,
      },
    });
    setIsUploadDialogOpen(false);
    resetForm();
  };

  const handlePublish = (id: string, currentState: boolean) => {
    publishMutation.mutate({ id, isPublished: !currentState });
  };

  const handleDownload = (material: { id: string; file_url?: string | null; title: string }) => {
    downloadMutation.mutate({ id: material.id, filePath: material.file_url || "", fileName: material.title });
  };

  const handleDelete = (material: { id: string; file_url?: string | null }) => {
    if (window.confirm("Are you sure you want to delete this material?")) {
      deleteMutation.mutate({ id: material.id, filePath: material.file_url || "" });
    }
  };

  const resetForm = () => {
    setSelectedFile(null);
    setFormData({ title: "", description: "", category: "notes", course_id: null, class_id: null, term_id: null, is_published: false });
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
        <ErrorState error={materialsError} title="Failed to load materials" message="There was an error loading the course materials. Please try again." />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Course Materials" description="Upload and manage learning materials for your courses" />

      {/* Summary Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Materials</CardTitle></CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{materials?.length || 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'success.main' }}>Published</CardTitle></CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{materials?.filter((m) => m.visibility === 'public' || m.visibility === 'students_only').length || 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Draft</CardTitle></CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'gray.600' }}>{materials?.filter((m) => m.visibility === 'draft').length || 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'primary.main' }}>Downloads</CardTitle></CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{0}</Box></CardContent>
        </Card>
      </Box>

      {/* Actions Bar */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ position: 'relative', flex: 1, maxWidth: '24rem' }}>
          <SearchIcon sx={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
          <Input placeholder="Search materials..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} sx={{ pl: 4.5 }} />
        </Box>
        {uploadsInBuild && (
          <Button onClick={() => setIsUploadDialogOpen(true)}>
            <UploadFileIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Upload Material
          </Button>
        )}
      </Box>

      <MaterialsTable
        materials={filteredMaterials}
        onPublish={handlePublish}
        onDownload={handleDownload}
        onDelete={handleDelete}
        onUploadClick={uploadsInBuild ? () => setIsUploadDialogOpen(true) : undefined}
      />

      {uploadsInBuild && (
        <UploadMaterialDialog
          open={isUploadDialogOpen}
          onOpenChange={setIsUploadDialogOpen}
          formData={formData}
          onFormDataChange={setFormData}
          onFileChange={setSelectedFile}
          onUpload={handleUpload}
          isUploading={uploadMutation.isPending}
        />
      )}
    </Box>
  );
}
