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
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

export function CourseMaterialsTab() {
  const { hasRole } = useAuth();
  const { data: materials, isLoading } = useCourseMaterials();
  const publishMutation = usePublishCourseMaterial();
  const deleteMutation = useDeleteCourseMaterial();
  const downloadMutation = useDownloadCourseMaterial();

  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; filePath: string } | null>(null);

  const canManage = hasRole('teacher') || hasRole('admin') || hasRole('principal') || hasRole('hod');
  const isStudent = hasRole('student');

  const filteredMaterials = materials?.filter((material: unknown) => {
    const matchesSearch =
      material.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      material.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      material.courses?.name?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory = categoryFilter === "all" || material.category === categoryFilter;

    // Students only see published materials
    if (isStudent) {
      return matchesSearch && matchesCategory && material.is_published;
    }

    return matchesSearch && matchesCategory;
  });

  const getFileIcon = (fileType: string) => {
    if (fileType.includes("pdf")) return "📄";
    if (fileType.includes("word") || fileType.includes("document")) return "📝";
    if (fileType.includes("presentation") || fileType.includes("powerpoint")) return "📊";
    if (fileType.includes("sheet") || fileType.includes("excel")) return "📊";
    if (fileType.includes("image")) return "🖼️";
    return "📎";
  };

  const getCategoryBadge = (category: string) => {
    const badges: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
      notes: { label: "Notes", variant: "default" },
      assignment: { label: "Assignment", variant: "secondary" },
      past_paper: { label: "Past Paper", variant: "outline" },
      reference: { label: "Reference", variant: "default" },
      other: { label: "Other", variant: "outline" },
    };
    const badge = badges[category] || badges.other;
    return <Badge variant={badge.variant}>{badge.label}</Badge>;
  };

  const handleDownload = (material: unknown) => {
    downloadMutation.mutate({
      id: material.id,
      filePath: material.file_path,
      fileName: material.file_name,
    });
  };

  const handleTogglePublish = (material: unknown) => {
    publishMutation.mutate({
      id: material.id,
      isPublished: !material.is_published,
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
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Course Materials</CardTitle>
              <CardDescription>
                {isStudent
                  ? "Download study materials, notes, and assignments"
                  : "Manage and upload learning materials for students"}
              </CardDescription>
            </div>
            {canManage && (
              <Button onClick={() => setUploadDialogOpen(true)}>
                <UploadIcon className="mr-2 h-4 w-4" />
                Upload Material
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search materials..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <FilterListIcon className="mr-2 h-4 w-4" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                <SelectItem value="notes">Notes</SelectItem>
                <SelectItem value="assignment">Assignments</SelectItem>
                <SelectItem value="past_paper">Past Papers</SelectItem>
                <SelectItem value="reference">Reference</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Materials Table */}
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading materials...</div>
          ) : filteredMaterials && filteredMaterials.length > 0 ? (
            <div className="border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Material</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Category</TableHead>
                    {canManage && <TableHead>Status</TableHead>}
                    <TableHead>Downloads</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredMaterials.map((material: unknown) => (
                    <TableRow key={material.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="text-xl">{getFileIcon(material.file_type)}</span>
                          <div>
                            <div className="font-medium">{material.title}</div>
                            {material.description && (
                              <div className="text-xs text-muted-foreground line-clamp-1">
                                {material.description}
                              </div>
                            )}
                            <div className="text-xs text-muted-foreground">
                              {(material.file_size / 1024 / 1024).toFixed(2)} MB
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{material.class_sections?.name || "-"}</TableCell>
                      <TableCell>{material.courses?.name || "-"}</TableCell>
                      <TableCell>{getCategoryBadge(material.category)}</TableCell>
                      {canManage && (
                        <TableCell>
                          {material.is_published ? (
                            <Badge variant="default" className="gap-1">
                              <VisibilityIcon className="h-3 w-3" />
                              Published
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="gap-1">
                              <VisibilityOffIcon className="h-3 w-3" />
                              Draft
                            </Badge>
                          )}
                        </TableCell>
                      )}
                      <TableCell>{material.download_count || 0}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {format(new Date(material.created_at), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDownload(material)}
                            disabled={downloadMutation.isPending}
                          >
                            <DownloadIcon className="h-4 w-4" />
                          </Button>
                          {canManage && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleTogglePublish(material)}
                                disabled={publishMutation.isPending}
                              >
                                {material.is_published ? (
                                  <VisibilityOffIcon className="h-4 w-4" />
                                ) : (
                                  <VisibilityIcon className="h-4 w-4" />
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => setDeleteConfirm({ id: material.id, filePath: material.file_path })}
                                disabled={deleteMutation.isPending}
                              >
                                <DeleteIcon className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <DescriptionIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="font-medium">No materials found</p>
              <p className="text-sm">
                {searchQuery || categoryFilter !== "all"
                  ? "Try adjusting your filters"
                  : canManage
                    ? "Upload your first material to get started"
                    : "No materials available yet"}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <UploadMaterialDialog
        open={uploadDialogOpen}
        onOpenChange={setUploadDialogOpen}
      />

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
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
