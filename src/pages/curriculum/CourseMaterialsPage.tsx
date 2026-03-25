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
import Box from "@mui/material/Box";

interface CourseMaterial { id: string; title: string; description?: string; file_name: string; file_path: string; file_size: number; file_type: string; category?: string; is_published?: boolean; download_count?: number; created_at: string }

export default function CourseMaterialsPage() {
  const { t } = useTranslation('pages');
  const { data: materials, isLoading, error: materialsError } = useCourseMaterials();
  const downloadMaterial = useDownloadCourseMaterial();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Course Materials" description="Manage course materials" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total</CardTitle>
            <FolderIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedMaterials.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Published</CardTitle>
            <CloudUploadIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{published.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Downloads</CardTitle>
            <DownloadIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{totalDownloads.toLocaleString()}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Storage</CardTitle>
            <DescriptionIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{formatBytes(totalSize)}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Materials</CardTitle><CardDescription>{typedMaterials.length} files</CardDescription></CardHeader>
        <CardContent>
          {typedMaterials.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>File</TableHead><TableHead sx={{ textAlign: 'center' }}>Category</TableHead><TableHead sx={{ textAlign: 'center' }}>Size</TableHead><TableHead sx={{ textAlign: 'center' }}>Downloads</TableHead><TableHead>Uploaded</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedMaterials.slice(0, 15).map((m) => (
                  <TableRow key={m.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{m.title}</TableCell>
                    <TableCell sx={{ maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.file_name}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={categoryColors[m.category || "other"] || ""}>{m.category || "other"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{formatBytes(m.file_size)}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{m.download_count || 0}</TableCell>
                    <TableCell>{format(new Date(m.created_at), "MMM d, yyyy")}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Button size="sm" variant="outline" onClick={() => downloadMaterial.mutate({ id: m.id, filePath: m.file_path, fileName: m.file_name })}>
                        <DownloadIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><FolderIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No materials</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
