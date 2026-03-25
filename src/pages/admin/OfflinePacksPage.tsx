/**
 * Offline Packs Page
 * Manage offline content packs for low-bandwidth access
 */

import CloudDownloadIcon from "@mui/icons-material/CloudDownload";
import { ErrorState } from "@/components/shared/ErrorState";
import FolderIcon from "@mui/icons-material/Folder";
import StorageIcon from "@mui/icons-material/Storage";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useOfflinePacks } from "@/hooks/useOfflinePacks";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface OfflinePack { id: string; name: string; description?: string; size_bytes?: number; file_count?: number; is_published?: boolean; download_count?: number; created_at?: string }

export default function OfflinePacksPage() {
  const { t } = useTranslation('pages');
  const { packs, isLoading, downloadPack, isDownloading, error } = useOfflinePacks();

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
  const typedPacks = (packs || []) as OfflinePack[];
  const publishedPacks = typedPacks.filter(p => p.is_published);
  const totalSize = typedPacks.reduce((s, p) => s + (p.size_bytes || 0), 0);

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Offline Packs" description="Download content for offline access" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Packs</CardTitle>
            <FolderIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedPacks.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Published</CardTitle>
            <CloudDownloadIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{publishedPacks.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Size</CardTitle>
            <StorageIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{formatSize(totalSize)}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Downloads</CardTitle>
            <CloudDownloadIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{typedPacks.reduce((s, p) => s + (p.download_count || 0), 0)}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Available Packs</CardTitle><CardDescription>{typedPacks.length} content packs</CardDescription></CardHeader>
        <CardContent>
          {typedPacks.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Description</TableHead><TableHead sx={{ textAlign: 'right' }}>Files</TableHead><TableHead sx={{ textAlign: 'right' }}>Size</TableHead><TableHead sx={{ textAlign: 'center' }}>Downloads</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedPacks.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{p.name}</TableCell>
                    <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'text.secondary' }}>{p.description || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>{p.file_count || 0}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>{formatSize(p.size_bytes || 0)}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{p.download_count || 0}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Button size="sm" variant="outline" onClick={() => downloadPack({ packId: p.id, deviceInfo: {} })} disabled={isDownloading}>
                        <CloudDownloadIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> Download
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><FolderIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No offline packs available</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
