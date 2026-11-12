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
import { useState } from "react";
import PlayCircleOutlineIcon from "@mui/icons-material/PlayCircleOutline";
import { MaterialOfflineSection } from "@/components/lms-offline/sections/MaterialOfflineSection";
import { LMS_OFFLINE_COPY } from "@/components/lms-offline/lms-offline-copy";

import Box from "@mui/material/Box";

interface CourseMaterial { id: string; title: string; description?: string | null; material_type?: string; file_url?: string | null; file_size_bytes?: number | null; category?: string; visibility?: 'public' | 'students_only' | 'draft'; download_count?: number; created_at: string }

export default function CourseMaterialsPage() {
  const { data: materials, isLoading, error, } = useCourseMaterials();
  const downloadMaterial = useDownloadCourseMaterial();
  // One selected material at a time; the feature 69 section mounts once for it (no per-row fan-out).
  const [selected, setSelected] = useState<{ id: string; title: string } | null>(null);

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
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
  // The /lms/materials/detailed DTO exposes `visibility`, not an is_published flag:
  // anything not left as a draft is considered published.
  const published = typedMaterials.filter(m => m.visibility === 'students_only' || m.visibility === 'public');
  const totalDownloads = typedMaterials.reduce((s, m) => s + (m.download_count || 0), 0);
  const totalSize = typedMaterials.reduce((s, m) => s + (m.file_size_bytes || 0), 0);
  // The wire shape carries file_url, not file_name; derive a display/download name.
  const fileNameOf = (m: CourseMaterial) => (m.file_url ? m.file_url.split('/').pop() || m.title : m.title);

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const categoryColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { notes: "secondary", assignment: "success", past_paper: "secondary", reference: "warning", other: "outline" };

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
                    <TableCell sx={{ maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{fileNameOf(m)}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={categoryColors[m.category || "other"] || "outline"}>{m.category || "other"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{formatBytes(m.file_size_bytes || 0)}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{m.download_count || 0}</TableCell>
                    <TableCell>{format(new Date(m.created_at), "MMM d, yyyy")}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Button size="sm" variant="outline" onClick={() => downloadMaterial.mutate({ id: m.id, filePath: m.file_url || '', fileName: fileNameOf(m) })}>
                        <DownloadIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                      <Button size="sm" variant="outline" aria-label={LMS_OFFLINE_COPY.materialOptionsFor(m.title)} data-testid={`material-options-${m.id}`} onClick={() => setSelected({ id: m.id, title: m.title })} sx={{ ml: 1 }}>
                        <PlayCircleOutlineIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><FolderIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No materials</p></Box>)}
        </CardContent>
      </Card>
      <MaterialOfflineSection materialId={selected?.id ?? null} materialTitle={selected?.title ?? null} onClose={() => setSelected(null)} />
    </Box>
  );
}
