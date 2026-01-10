/**
 * Course Materials Page
 * View and manage course materials and uploads
 */

import FolderIcon from "@mui/icons-material/Folder";
import { ErrorState } from "@/components/shared/ErrorState";
import DescriptionIcon from "@mui/icons-material/Description";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import DownloadIcon from "@mui/icons-material/Download";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCourseMaterials, useDownloadCourseMaterial } from "@/hooks/useCourseMaterials";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface CourseMaterial { id: string; title: string; description?: string; file_name: string; file_path: string; file_size: number; file_type: string; category?: string; is_published?: boolean; download_count?: number; created_at: string }

export default function CourseMaterialsPage() {
  const { t } = useTranslation('pages');
  const { data: materials, isLoading, error: materialsError } = useCourseMaterials();
  const downloadMaterial = useDownloadCourseMaterial();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
  const typedMaterials = (materials || []) as CourseMaterial[];
  const published = typedMaterials.filter(m => m.is_published);
  const totalDownloads = typedMaterials.reduce((s, m) => s + (m.download_count || 0), 0);
  const totalSize = typedMaterials.reduce((s, m) => s + (m.file_size || 0), 0);

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const categoryColors: Record<string, string> = { notes: "bg-blue-100 text-blue-800", assignment: "bg-green-100 text-green-800", past_paper: "bg-purple-100 text-purple-800", reference: "bg-orange-100 text-orange-800", other: "bg-gray-100 text-gray-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Course Materials" description="Manage course materials" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
            <FolderIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedMaterials.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Published</CardTitle>
            <CloudUploadIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{published.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Downloads</CardTitle>
            <DownloadIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{totalDownloads.toLocaleString()}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Storage</CardTitle>
            <DescriptionIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{formatBytes(totalSize)}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Materials</CardTitle><CardDescription>{typedMaterials.length} files</CardDescription></CardHeader>
        <CardContent>
          {typedMaterials.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>File</TableHead><TableHead className="text-center">Category</TableHead><TableHead className="text-center">Size</TableHead><TableHead className="text-center">Downloads</TableHead><TableHead>Uploaded</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedMaterials.slice(0, 15).map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="font-medium">{m.title}</TableCell>
                    <TableCell className="max-w-[150px] truncate">{m.file_name}</TableCell>
                    <TableCell className="text-center"><Badge className={categoryColors[m.category || "other"] || ""}>{m.category || "other"}</Badge></TableCell>
                    <TableCell className="text-center">{formatBytes(m.file_size)}</TableCell>
                    <TableCell className="text-center">{m.download_count || 0}</TableCell>
                    <TableCell>{format(new Date(m.created_at), "MMM d, yyyy")}</TableCell>
                    <TableCell className="text-center">
                      <Button size="sm" variant="outline" onClick={() => downloadMaterial.mutate({ id: m.id, filePath: m.file_path, fileName: m.file_name })}>
                        <DownloadIcon className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><FolderIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No materials</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
