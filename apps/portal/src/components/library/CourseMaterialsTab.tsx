import { useState } from "react";
import DeleteIcon from "@mui/icons-material/Delete";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import FilterListIcon from "@mui/icons-material/FilterList";
import SearchIcon from "@mui/icons-material/Search";
import UploadIcon from "@mui/icons-material/Upload";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  useCourseMaterials,
  usePublishCourseMaterial,
  useDeleteCourseMaterial,
  useDownloadCourseMaterial
} from "@/hooks/useCourseMaterials";
import { UploadMaterialDialog } from "./UploadMaterialDialog";
import { portalFileUploadsInBuild } from "@/lib/files/portal-upload-gate";
import {
  MATERIAL_TYPE_KEYS,
  MATERIAL_TYPE_LABELS,
  NOT_AVAILABLE,
  toCourseMaterialView,
  type CourseMaterialView,
} from "./courseMaterialView";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Box } from "@mui/material";
import { LmsCapabilityGate } from "@/components/lms/LmsCapabilityGate";

/** FR-001 / US-66.1: offered only when the profile enables LMS materials. */
export function CourseMaterialsTab() {
  return <LmsCapabilityGate capability="materials"><CourseMaterialsTabContent /></LmsCapabilityGate>;
}

function CourseMaterialsTabContent() {
  const { hasRole } = useAuth();
  const { data: materials, isLoading, isError } = useCourseMaterials();
  const publishMutation = usePublishCourseMaterial();
  const deleteMutation = useDeleteCourseMaterial();
  const downloadMutation = useDownloadCourseMaterial();

  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; filePath: string } | null>(null);

  const canManage = hasRole('teacher') || hasRole('admin') || hasRole('principal') || hasRole('hod');
  const isStudent = hasRole('student');
  const canUpload = canManage && portalFileUploadsInBuild(); // G4.5, OWNER-FILE-001

  // Map the backend payload ONCE into a typed view model; the table below never
  // touches a raw response field.
  const views: CourseMaterialView[] = (materials ?? []).map(toCourseMaterialView);

  const needle = searchQuery.trim().toLowerCase();
  const filteredMaterials = views.filter((material) => {
    const matchesSearch = needle === "" || material.searchText.includes(needle);
    const matchesType = typeFilter === "all" || material.materialType === typeFilter;

    // Students only see published materials
    if (isStudent) {
      return matchesSearch && matchesType && material.isPublished;
    }

    return matchesSearch && matchesType;
  });

  const handleDownload = (material: CourseMaterialView) => {
    downloadMutation.mutate({
      id: material.id,
      filePath: material.filePath ?? "",
      fileName: material.fileName,
    });
  };

  const handleTogglePublish = (material: CourseMaterialView) => {
    publishMutation.mutate({
      id: material.id,
      isPublished: !material.isPublished,
    });
  };

  const handleDelete = () => {
    if (deleteConfirm) {
      deleteMutation.mutate(deleteConfirm);
      setDeleteConfirm(null);
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <CardTitle>Course Materials</CardTitle>
              <CardDescription>
                {isStudent
                  ? "Download study materials, notes, and assignments"
                  : "Manage and upload learning materials for students"}
              </CardDescription>
            </div>
            {canUpload && (
              <Button onClick={() => setUploadDialogOpen(true)}>
                <UploadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Upload Material
              </Button>
            )}
          </Box>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* Filters */}
          <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, gap: 1.5 }}>
            <Box sx={{ position: 'relative', flex: 1 }}>
              <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
              <Input
                placeholder="Search materials..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                sx={{ pl: 5 }}
              />
            </Box>
            {/* course_materials has no `category` column — `material_type` is the
                only classification the backend stores, so that is what we filter on. */}
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger sx={{ width: { sm: '180px' } }}>
                <FilterListIcon sx={{ mr: 1, height: 16, width: 16 }} />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {MATERIAL_TYPE_KEYS.map((key) => (
                  <SelectItem key={key} value={key}>{MATERIAL_TYPE_LABELS[key]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          {/* Materials Table */}
          {isLoading ? (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>Loading materials...</Box>
          ) : isError ? (
            // A failed load is NOT an empty library — say so, so nobody reads
            // "No materials found" as "this class has no materials".
            <Box sx={{ textAlign: 'center', py: 6, color: 'error.main' }}>
              <Box component="p" sx={{ fontWeight: 500 }}>Couldn&apos;t load course materials</Box>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>
                The list is unavailable right now. Refresh to try again.
              </Box>
            </Box>
          ) : filteredMaterials.length > 0 ? (
            <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2 }}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Material</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Type</TableHead>
                    {canManage && <TableHead>Status</TableHead>}
                    <TableHead>Date</TableHead>
                    <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredMaterials.map((material) => (
                    <TableRow key={material.id}>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box component="span" sx={{ fontSize: '1.25rem' }}>{material.icon}</Box>
                          <div>
                            <Box sx={{ fontWeight: 500 }}>{material.title}</Box>
                            {material.description && (
                              <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical' }}>
                                {material.description}
                              </Box>
                            )}
                            <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                              {material.sizeLabel}
                            </Box>
                          </div>
                        </Box>
                      </TableCell>
                      <TableCell>{material.className || NOT_AVAILABLE}</TableCell>
                      <TableCell>{material.courseName || NOT_AVAILABLE}</TableCell>
                      <TableCell><Badge variant="outline">{material.typeLabel}</Badge></TableCell>
                      {canManage && (
                        <TableCell>
                          {material.isPublished ? (
                            <Badge variant="default" sx={{ gap: 0.5 }}>
                              <VisibilityIcon sx={{ height: 12, width: 12 }} />
                              Published
                            </Badge>
                          ) : (
                            <Badge variant="secondary" sx={{ gap: 0.5 }}>
                              <VisibilityOffIcon sx={{ height: 12, width: 12 }} />
                              Draft
                            </Badge>
                          )}
                        </TableCell>
                      )}
                      <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {material.createdAt ? format(material.createdAt, "MMM d, yyyy") : NOT_AVAILABLE}
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                          <Button
                            size="sm"
                            variant="outline"
                            aria-label={`Download ${material.title}`}
                            onClick={() => handleDownload(material)}
                            // A link-only material has no stored file: the button
                            // would 404, so it must not claim otherwise.
                            disabled={downloadMutation.isPending || !material.filePath}
                          >
                            <DownloadIcon sx={{ height: 16, width: 16 }} />
                          </Button>
                          {canManage && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                aria-label={`${material.isPublished ? 'Unpublish' : 'Publish'} ${material.title}`}
                                onClick={() => handleTogglePublish(material)}
                                disabled={publishMutation.isPending}
                              >
                                {material.isPublished ? (
                                  <VisibilityOffIcon sx={{ height: 16, width: 16 }} />
                                ) : (
                                  <VisibilityIcon sx={{ height: 16, width: 16 }} />
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                aria-label={`Delete ${material.title}`}
                                onClick={() => setDeleteConfirm({ id: material.id, filePath: material.filePath ?? "" })}
                                disabled={deleteMutation.isPending}
                              >
                                <DeleteIcon sx={{ height: 16, width: 16 }} />
                              </Button>
                            </>
                          )}
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
              <Box component="p" sx={{ fontWeight: 500 }}>No materials found</Box>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>
                {searchQuery || typeFilter !== "all"
                  ? "Try adjusting your filters"
                  : canUpload
                    ? "Upload your first material to get started"
                    : "No materials available yet"}
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>

      {canUpload && <UploadMaterialDialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen} />}

      <AlertDialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Material</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this material? This action cannot be undone and the file will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} color="error">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
