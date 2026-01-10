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

interface OfflinePack { id: string; name: string; description?: string; size_bytes?: number; file_count?: number; is_published?: boolean; download_count?: number; created_at?: string }

export default function OfflinePacksPage() {
  const { t } = useTranslation('pages');
  const { packs, isLoading, downloadPack, isDownloading, error } = useOfflinePacks();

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
  const typedPacks = (packs || []) as OfflinePack[];
  const publishedPacks = typedPacks.filter(p => p.is_published);
  const totalSize = typedPacks.reduce((s, p) => s + (p.size_bytes || 0), 0);

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Offline Packs" description="Download content for offline access" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Packs</CardTitle>
            <FolderIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedPacks.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Published</CardTitle>
            <CloudDownloadIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{publishedPacks.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Size</CardTitle>
            <StorageIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{formatSize(totalSize)}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Downloads</CardTitle>
            <CloudDownloadIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{typedPacks.reduce((s, p) => s + (p.download_count || 0), 0)}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Available Packs</CardTitle><CardDescription>{typedPacks.length} content packs</CardDescription></CardHeader>
        <CardContent>
          {typedPacks.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Description</TableHead><TableHead className="text-right">Files</TableHead><TableHead className="text-right">Size</TableHead><TableHead className="text-center">Downloads</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedPacks.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell className="max-w-[200px] truncate text-muted-foreground">{p.description || "-"}</TableCell>
                    <TableCell className="text-right">{p.file_count || 0}</TableCell>
                    <TableCell className="text-right">{formatSize(p.size_bytes || 0)}</TableCell>
                    <TableCell className="text-center">{p.download_count || 0}</TableCell>
                    <TableCell className="text-center">
                      <Button size="sm" variant="outline" onClick={() => downloadPack({ packId: p.id, deviceInfo: {} })} disabled={isDownloading}>
                        <CloudDownloadIcon className="h-4 w-4 mr-1" /> Download
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><FolderIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No offline packs available</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
